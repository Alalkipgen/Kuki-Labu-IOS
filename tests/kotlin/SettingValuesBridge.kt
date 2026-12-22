// Settings restore: inspect typed values from Android Backup.kt using synthetic backups.
import com.kukilabu.domain.Backup
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive

fun main() {
    generateSequence(::readLine).forEach { raw ->
        when (val result = Backup.parse(raw)) {
            is Backup.Decoded.Ok -> {
                val mapped = Backup.settingValues(result.contents.settings).mapValues { (_, value) ->
                    when (value) {
                        is Int -> JsonPrimitive(value)
                        is Boolean -> JsonPrimitive(value)
                        else -> JsonPrimitive(value.toString())
                    }
                }
                println(JsonObject(mapped).toString())
            }
            else -> println("null")
        }
    }
}
