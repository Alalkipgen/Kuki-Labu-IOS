// UI variants: synthetic differential probe against the pinned Android codec.
import com.kukilabu.domain.VariantCodec

fun main(args: Array<String>) {
    generateSequence(::readLine).forEach { raw ->
        val value = VariantCodec.parseOverrides(raw)
        println(when (args.firstOrNull()) {
            "themes" -> VariantCodec.serializeSavedThemes(VariantCodec.parseSavedThemes(raw))
            "choices" -> "${value.hasCustomizations()}|${value.hasThemeCustomizations()}|" +
                VariantCodec.serializeOverrides(value.readerChoicesOnly()) + "|" +
                VariantCodec.serializeOverrides(value.keptAcrossPresets())
            else -> VariantCodec.serializeOverrides(value)
        })
    }
}
