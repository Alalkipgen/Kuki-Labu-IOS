// Backup hexadecimal numbers: Java's actual parser is the compatibility oracle.
fun main() {
    generateSequence(::readLine).forEach { input ->
        try {
            val value = java.lang.Double.parseDouble(input)
            println(java.lang.Long.toUnsignedString(java.lang.Double.doubleToRawLongBits(value), 16).padStart(16, '0'))
        } catch (_: NumberFormatException) {
            println("invalid")
        }
    }
}
