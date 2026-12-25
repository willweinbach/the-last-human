import Foundation
import Security
// Local-only credential helper. The app server invokes it via a private pipe.
// Never write the password to an interactive terminal or to a file.
let lookup:[String:Any] = [
 kSecClass as String:kSecClassGenericPassword,
 kSecAttrService as String:"The Last Human · local game server",
 kSecAttrAccount as String:"OpenAI",
 kSecAttrSynchronizable as String:false
]
func end(_ status: OSStatus) -> Never {
 if status != errSecSuccess {
  FileHandle.standardError.write(Data("Keychain returned \(status)\n".utf8))
 }
 exit(status == errSecSuccess ? 0:1)
}
switch CommandLine.arguments.dropFirst().first {
case "store":
 guard isatty(STDIN_FILENO)==0, let input=String(data:FileHandle.standardInput.readDataToEndOfFile(),encoding:.utf8)?.trimmingCharacters(in:.whitespacesAndNewlines), input.hasPrefix("sk-"), input.count>40, !input.contains(where:{$0.isWhitespace}) else {exit(2)}
 var add=lookup
 add[kSecValueData as String]=Data(input.utf8)
 add[kSecAttrLabel as String]="The Last Human — OpenAI"
 end(SecItemAdd(add as CFDictionary,nil))
case "read":
 var st=stat()
 guard fstat(STDOUT_FILENO,&st)==0 && ((st.st_mode & S_IFMT)==S_IFIFO || (st.st_mode & S_IFMT)==S_IFSOCK) else {exit(2)}
 var get=lookup
 get[kSecReturnData as String]=true
 var result:CFTypeRef?
 let status=SecItemCopyMatching(get as CFDictionary,&result)
 guard let value=result as? Data else {end(status)}
 FileHandle.standardOutput.write(value)
case "forget":
 end(SecItemDelete(lookup as CFDictionary))
default:exit(2)
}
