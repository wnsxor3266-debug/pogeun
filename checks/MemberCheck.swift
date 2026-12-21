import Foundation

@main struct Check {
    static func main() async throws {
        let stub: MemberClient.Post = { path, token, body in
            if path.contains("/token?") {
                return Data(#"{"access_token":"fake","user":{"id":"u","email_confirmed_at":"yes"}}"#.utf8)
            }
            precondition(token == "fake")
            if path.hasSuffix("read_sleep_account") {return Data("[]".utf8)}
            if path.hasSuffix("save_sleep_account") {
                let data = try JSONSerialization.jsonObject(with:body) as! [String:Any]
                let version = data["p_revision"] as! Int
                precondition(data["p_plan"] is NSNull)
                if version == 0 { precondition((data["p_logs"] as! [Any]).isEmpty) }
                return Data(String(version+1).utf8)
            }
            precondition(path.contains("erase_sleep_account") || path.contains("/logout"))
            return Data()
        }
        let client = try await MemberClient.login(post:stub,email:"test@example.invalid",password:"test-only")
        let old = try await client.read()
        precondition(old == nil)
        do { _ = try await client.enable(consent:false);fatalError() } catch MemberClient.Failure.consent {}
        let v = try await client.enable(consent:true)
        let w = try await client.save(expected:v,logs:[],plan:nil)
        precondition(w==2)
        do { _ = try await client.save(expected:v,logs:[],plan:nil);fatalError() } catch MemberClient.Failure.stale {}
        try await client.erase(expected:w)
        try await client.logout()
        do { _ = try await client.read();fatalError() } catch MemberClient.Failure.session {}
        print("Swift member contract passed")
    }
}
