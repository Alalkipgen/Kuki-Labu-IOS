// Backup compatibility: compare synthetic inputs with the pinned Android codec.
import com.kukilabu.domain.Backup
import java.util.Base64

fun main() {
    val decoder = Base64.getDecoder()
    val encoder = Base64.getEncoder()
    generateSequence(::readLine).forEach { line ->
        val raw = String(decoder.decode(line), Charsets.UTF_8)
        when (val result = Backup.parse(raw)) {
            is Backup.Decoded.Ok -> try { println("ok:" + encoder.encodeToString(Backup.encode(result.contents).toByteArray(Charsets.UTF_8))) } catch (_: IllegalArgumentException) { println("encodeError") }
            Backup.Decoded.NotABackup -> println("notABackup")
            Backup.Decoded.TooNew -> println("tooNew")
            Backup.Decoded.TooLarge -> println("tooLarge")
        }
    }
}
