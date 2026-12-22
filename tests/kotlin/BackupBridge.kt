// Backup interoperability: invoke Android's real codec with synthetic JSON on stdin.
import com.kukilabu.domain.Backup

fun main() {
    val raw = System.`in`.bufferedReader(Charsets.UTF_8).readText()
    when (val result = Backup.parse(raw)) {
        is Backup.Decoded.Ok -> print(Backup.encode(result.contents))
        Backup.Decoded.NotABackup -> { System.err.println("notABackup"); kotlin.system.exitProcess(2) }
        Backup.Decoded.TooNew -> { System.err.println("tooNew"); kotlin.system.exitProcess(2) }
        Backup.Decoded.TooLarge -> { System.err.println("tooLarge"); kotlin.system.exitProcess(2) }
    }
}
