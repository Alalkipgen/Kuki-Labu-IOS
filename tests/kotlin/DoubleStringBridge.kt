// Backup decimal formatting: Java's actual formatter is the compatibility oracle.
fun main() {
    generateSequence(::readLine).forEach { input ->
        val bits = java.lang.Long.parseUnsignedLong(input, 16)
        println(java.lang.Double.toString(java.lang.Double.longBitsToDouble(bits)))
    }
}
