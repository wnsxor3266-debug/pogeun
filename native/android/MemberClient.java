package cloud.pogeun.app;

import java.io.*;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONArray;
import org.json.JSONObject;

/** Call on a worker thread. One immutable session per login, never stored on disk. */
public final class MemberClient {
    public interface Transport { String post(String path, String bearer, JSONObject body) throws Exception; }
    public static Transport supabase(String project, String publicKey) {
        if (!project.matches("[a-z0-9]{20}") || !publicKey.matches("sb_publishable_[A-Za-z0-9_-]+"))
            throw new IllegalArgumentException("Invalid public config");
        return (path,bearer,body) -> {
            URL url = new URL("https://"+project+".supabase.co"+path);
            HttpsURLConnection c = (HttpsURLConnection)url.openConnection();
            try {
                c.setInstanceFollowRedirects(false);
                c.setUseCaches(false);
                c.setConnectTimeout(10000);
                c.setReadTimeout(15000);
                c.setRequestMethod("POST");
                c.setRequestProperty("apikey",publicKey);
                c.setRequestProperty("Content-Type","application/json");
                if (bearer != null) c.setRequestProperty("Authorization","Bearer "+bearer);
                c.setDoOutput(true);
                try (OutputStream out=c.getOutputStream()) {
                    out.write(body.toString().getBytes(StandardCharsets.UTF_8));
                }
                int status=c.getResponseCode();
                InputStream stream=status>=200 && status<300 ? c.getInputStream() : c.getErrorStream();
                StringBuilder text=new StringBuilder();
                if(stream!=null) try(Reader in=new InputStreamReader(stream,StandardCharsets.UTF_8)) {
                    char[] buf=new char[4096];
                    for(int n;(n=in.read(buf))!=-1;) {
                        if(text.length()+n>4000000)throw new IOException("response size");
                        text.append(buf,0,n);
                    }
                }
                if(status<200 || status>=300) {
                    JSONObject err=new JSONObject();
                    try {err=new JSONObject(text.toString());}catch(Exception ignored){}
                    throw new IOException("40001".equals(err.optString("code"))?"conflict":"request "+status);
                }
                return text.toString();
            } finally {c.disconnect();}
        };
    }
    public static void signup(Transport api,String email,String password,boolean accepted) throws Exception {
        if(!accepted || password.length()<10 || password.getBytes(StandardCharsets.UTF_8).length>72)
            throw new IllegalArgumentException("check consent and password");
        api.post("/auth/v1/signup",null,new JSONObject().put("email",email).put("password",password)
            .put("data",new JSONObject().put("account_notice","v1").put("over_14",true)
                .put("agreed_at",Instant.now().toString())));
    }
    public static MemberClient login(Transport api,String email,String password) throws Exception {
        return new MemberClient(api,api.post("/auth/v1/token?grant_type=password",null,
            new JSONObject().put("email",email).put("password",password)));
    }
    public static MemberClient verify(Transport api,String email,String code) throws Exception {
        return new MemberClient(api,api.post("/auth/v1/verify",null,new JSONObject()
            .put("email",email).put("token",code).put("type","signup")));
    }
    private final Transport api;
    private String token;
    public final String owner;
    private long revision=-1;
    private MemberClient(Transport api,String json) throws Exception {
        JSONObject session=new JSONObject(json), user=session.getJSONObject("user");
        if(user.isNull("email_confirmed_at"))throw new IOException("verify email");
        this.api=api;
        token=session.getString("access_token");
        owner=user.getString("id");
    }
    private void requireLogin() throws IOException {
        if(token==null || token.isEmpty())throw new IOException("login");
    }
    public synchronized JSONObject read() throws Exception {
        requireLogin();
        revision=-1;
        JSONArray rows=new JSONArray(api.post("/rest/v1/rpc/read_sleep_account",token,new JSONObject()));
        if(rows.length()==0){revision=0;return null;}
        JSONObject row=rows.getJSONObject(0);
        if(rows.length()!=1 || !owner.equals(row.getString("user_id")) ||
            !"v1".equals(row.getString("consent_version")) || row.getLong("revision")<=0)
            throw new IOException("owner or consent");
        revision=row.getLong("revision");
        return row;
    }
    public synchronized long enable(boolean consent) throws Exception {
        if(!consent || revision!=0)throw new IOException("consent");
        return write(0,new JSONArray(),null);
    }
    public synchronized long save(long expected,JSONArray journal,JSONObject plan) throws Exception {
        if(expected<=0)throw new IOException("not enabled");
        return write(expected,journal,plan);
    }
    private long write(long expected,JSONArray logs,JSONObject plan) throws Exception {
        requireLogin();
        if(revision!=expected || logs==null)throw new IOException("refresh");
        revision=-1;
        JSONObject data=new JSONObject().put("p_revision",expected).put("p_logs",logs)
            .put("p_plan",plan==null?JSONObject.NULL:plan).put("p_consent_version","v1");
        long next=Long.parseLong(api.post("/rest/v1/rpc/save_sleep_account",token,data).trim());
        if(next<=expected)throw new IOException("revision");
        return revision=next;
    }
    public synchronized void erase(long expected) throws Exception {
        requireLogin();
        if(expected<=0 || expected!=revision)throw new IOException("refresh");
        revision=-1;
        api.post("/rest/v1/rpc/erase_sleep_account",token,new JSONObject().put("p_revision",expected));
        revision=0;
    }
    public synchronized void logout() throws Exception {
        String old=token;
        token=null;revision=-1;
        if(old!=null)api.post("/auth/v1/logout?scope=local",old,new JSONObject());
    }
}
