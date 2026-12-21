import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

struct JournalNight: Codable, Sendable {
    let date, bedTime, wakeTime: String
    let quality, durationMinutes, score: Int
}
struct JournalPlan: Codable, Sendable {
    let bedtime: Int64
    let latency, cycles: Int
}
struct JournalAccount: Decodable, Sendable {
    let user_id, consent_version: String
    let revision: Int
    let logs: [JournalNight]
    let plan: JournalPlan?
}

private final class NoRedirect: NSObject, URLSessionTaskDelegate, @unchecked Sendable {
    func urlSession(_ session: URLSession, task: URLSessionTask,
                    willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest,
                    completionHandler: @escaping @Sendable (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}

actor MemberClient {
    enum Failure: Error { case configuration, consent, session, stale, unavailable }
    typealias Post = @Sendable (String, String?, Data) async throws -> Data
    nonisolated let owner: String
    private var token: String?
    private var revision = -1
    private var busy = false
    private let post: Post
    private struct Session: Decodable {
        struct User: Decodable { let id: String; let email_confirmed_at: String }
        let access_token: String
        let user: User
    }
    private init(post: @escaping Post, data: Data) throws {
        let session = try JSONDecoder().decode(Session.self, from: data)
        guard !session.access_token.isEmpty, !session.user.email_confirmed_at.isEmpty else { throw Failure.session }
        owner = session.user.id
        token = session.access_token
        self.post = post
    }
    static func supabase(project: String, publicKey: String) throws -> Post {
        guard project.range(of: "^[a-z0-9]{20}$", options: .regularExpression) != nil,
              publicKey.hasPrefix("sb_publishable_") else { throw Failure.configuration }
        let config = URLSessionConfiguration.ephemeral
        config.httpShouldSetCookies = false
        config.urlCache = nil
        let client = URLSession(configuration: config, delegate: NoRedirect(), delegateQueue: nil)
        return { path, token, body in
            guard path.hasPrefix("/auth/v1/") || path.hasPrefix("/rest/v1/rpc/"),
                  let url = URL(string: "https://" + project + ".supabase.co" + path) else { throw Failure.configuration }
            var request = URLRequest(url: url, timeoutInterval: 15)
            request.httpMethod = "POST"
            request.setValue(publicKey, forHTTPHeaderField: "apikey")
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            if let token { request.setValue("Bearer " + token, forHTTPHeaderField: "Authorization") }
            request.httpBody = body
            let (data, response) = try await client.data(for: request)
            guard data.count <= 4_000_000, let status = (response as? HTTPURLResponse)?.statusCode else { throw Failure.unavailable }
            if status == 401 || status == 403 { throw Failure.session }
            guard (200..<300).contains(status) else {
                let error = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
                if error?["code"] as? String == "40001" { throw Failure.stale }
                throw Failure.unavailable
            }
            return data
        }
    }
    static func signup(post: Post, email: String, password: String, accepted: Bool) async throws {
        guard accepted, password.count >= 10, password.utf8.count <= 72 else { throw Failure.consent }
        let body: [String:Any] = ["email":email,"password":password,"data":[
            "account_notice":"v1","over_14":true,"agreed_at":ISO8601DateFormatter().string(from: Date())]]
        _ = try await post("/auth/v1/signup",nil,JSONSerialization.data(withJSONObject:body))
    }
    static func login(post: @escaping Post, email: String, password: String) async throws -> MemberClient {
        let body = try JSONEncoder().encode(["email":email,"password":password])
        let data = try await post("/auth/v1/token?grant_type=password",nil,body)
        return try MemberClient(post:post,data:data)
    }
    static func verify(post: @escaping Post, email: String, code: String) async throws -> MemberClient {
        let body = try JSONEncoder().encode(["email":email,"token":code,"type":"signup"])
        let data = try await post("/auth/v1/verify",nil,body)
        return try MemberClient(post:post,data:data)
    }
    private func rpc(_ name: String, _ body: Data) async throws -> Data {
        guard let token, !busy else { throw Failure.session }
        busy = true
        revision = -1
        defer { busy = false }
        let data = try await post("/rest/v1/rpc/" + name,token,body)
        guard self.token != nil else { throw Failure.session }
        return data
    }
    func read() async throws -> JournalAccount? {
        let data = try await rpc("read_sleep_account",Data("{}".utf8))
        let rows = try JSONDecoder().decode([JournalAccount].self,from:data)
        guard let row = rows.first else { revision = 0; return nil }
        guard rows.count == 1, row.user_id == owner, row.consent_version == "v1", row.revision > 0 else { throw Failure.session }
        revision = row.revision
        return row
    }
    func enable(consent: Bool) async throws -> Int {
        guard consent, revision == 0 else { throw Failure.consent }
        return try await write(0,[],nil)
    }
    func save(expected: Int, logs: [JournalNight], plan: JournalPlan?) async throws -> Int {
        guard expected > 0 else { throw Failure.consent }
        return try await write(expected,logs,plan)
    }
    private func write(_ expected: Int,_ logs: [JournalNight],_ plan: JournalPlan?) async throws -> Int {
        guard revision == expected else { throw Failure.stale }
        let encoder = JSONEncoder()
        let args: [String:Any] = ["p_revision":expected,"p_consent_version":"v1",
            "p_logs":try JSONSerialization.jsonObject(with:encoder.encode(logs)),
            "p_plan":try JSONSerialization.jsonObject(with:encoder.encode(plan),options:.fragmentsAllowed)]
        let data = try await rpc("save_sleep_account",JSONSerialization.data(withJSONObject:args))
        let next = try JSONDecoder().decode(Int.self,from:data)
        guard next > expected else { throw Failure.stale }
        revision = next
        return next
    }
    func erase(expected: Int) async throws {
        guard expected > 0, revision == expected else { throw Failure.stale }
        _ = try await rpc("erase_sleep_account",JSONEncoder().encode(["p_revision":expected]))
        revision = 0
    }
    func logout() async throws {
        guard let old = token else { return }
        token = nil
        revision = -1
        _ = try await post("/auth/v1/logout?scope=local",old,Data("{}".utf8))
    }
}
