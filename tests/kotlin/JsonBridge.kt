import kotlinx.serialization.json.*
fun project(value: JsonElement): JsonElement = when(value) {
  is JsonObject -> buildJsonArray { add(JsonPrimitive("object")); add(JsonArray(value.map { (key, node) -> JsonArray(listOf(JsonPrimitive(key),project(node))) })) }
  is JsonArray -> buildJsonArray { add(JsonPrimitive("array")); add(JsonArray(value.map(::project))) }
  is JsonPrimitive -> buildJsonArray { add(JsonPrimitive("primitive")); add(JsonPrimitive(value.isString)); add(JsonArray(value.content.map { JsonPrimitive(it.code) })) }
}
fun main(){System.`in`.bufferedReader(Charsets.UTF_8).lineSequence().forEach{line->val raw=Json.parseToJsonElement(line).jsonPrimitive.content;val result=try{buildJsonArray{add(JsonPrimitive(true));add(project(Json.parseToJsonElement(raw)))}}catch(e:Exception){buildJsonArray{add(JsonPrimitive(false))}};println(result.toString())}}
