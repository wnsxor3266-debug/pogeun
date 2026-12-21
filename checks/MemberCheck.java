package cloud.pogeun.app;

import org.json.JSONArray;
import org.json.JSONObject;
import java.io.IOException;

public class MemberCheck {
    public static void main(String[] args) throws Exception {
        MemberClient.Transport stub=(path,bearer,body)->{
            if(path.contains("/token?")) return "{\"access_token\":\"fake\",\"user\":{\"email_confirmed_at\":\"ok\",\"id\":\"u\"}}";
            if(!"fake".equals(bearer))throw new AssertionError();
            if(path.endsWith("read_sleep_account"))return "[]";
            if(path.endsWith("save_sleep_account")) {
                if(body.getLong("p_revision")==0 && body.getJSONArray("p_logs").length()!=0)throw new AssertionError();
                return String.valueOf(body.getLong("p_revision")+1);
            }
            if(path.contains("erase_sleep_account") || path.contains("/logout"))return "";
            throw new AssertionError();
        };
        MemberClient c=MemberClient.login(stub,"test@example.invalid","test-only");
        if(c.read()!=null)throw new AssertionError();
        try {c.enable(false);throw new AssertionError();}catch(IOException expected){}
        if(c.enable(true)!=1)throw new AssertionError();
        if(c.save(1,new JSONArray(),null)!=2)throw new AssertionError();
        try {c.save(1,new JSONArray(),null);throw new AssertionError();}catch(IOException expected){}
        c.erase(2);
        c.logout();
        try {c.read();throw new AssertionError();}catch(IOException expected){}
        System.out.println("Android member contract passed");
    }
}
