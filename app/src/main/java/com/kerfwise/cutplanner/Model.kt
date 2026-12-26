package com.kerfwise.cutplanner

import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

enum class Material { SHEET, BAR }

fun newId(): String = UUID.randomUUID().toString()

/** A piece the user wants. For bars [width] is always 1. Grain runs along the length. */
data class Part(
    val id: String = newId(), val name: String, val length: Long, val width: Long,
    val qty: Int, val canRotate: Boolean = true,
)

/** Material to cut from. [qty] null means "as many as needed". */
data class Stock(
    val id: String = newId(), val name: String, val length: Long, val width: Long,
    val qty: Int? = null, val price: Double? = null, val binId: String? = null,
) {
    val isOffcut get() = binId != null
}

data class Offcut(
    val id: String = newId(), val material: Material, val label: String,
    val length: Long, val width: Long, val fromProject: String? = null,
)

data class Project(
    val id: String = newId(), val name: String, val material: Material, val unit: LengthUnit,
    val kerf: Long, val trim: Long = 0, val stock: List<Stock> = emptyList(),
    val parts: List<Part> = emptyList(), val finished: Boolean = false,
    val updated: Long = System.currentTimeMillis(),
)

data class AppData(val projects: List<Project> = emptyList(), val offcuts: List<Offcut> = emptyList())

/** 0 -> A, 25 -> Z, 26 -> AA */
fun partCode(i: Int): String = if (i < 26) "${'A' + i}" else partCode(i / 26 - 1) + ('A' + i % 26)

object Json {
    fun encode(d: AppData): String = JSONObject().put("version", 1)
        .put("projects", d.projects.arr { p ->
            JSONObject().put("id", p.id).put("name", p.name).put("material", p.material.name)
                .put("unit", p.unit.name).put("kerf", p.kerf).put("trim", p.trim)
                .put("finished", p.finished).put("updated", p.updated)
                .put("stock", p.stock.arr {
                    JSONObject().put("id", it.id).put("name", it.name).put("l", it.length).put("w", it.width)
                        .putOpt("qty", it.qty).putOpt("price", it.price).putOpt("bin", it.binId)
                })
                .put("parts", p.parts.arr {
                    JSONObject().put("id", it.id).put("name", it.name).put("l", it.length).put("w", it.width)
                        .put("qty", it.qty).put("rot", it.canRotate)
                })
        })
        .put("offcuts", d.offcuts.arr {
            JSONObject().put("id", it.id).put("material", it.material.name).put("label", it.label)
                .put("l", it.length).put("w", it.width).putOpt("from", it.fromProject)
        }).toString()

    fun decode(s: String): AppData {
        val o = JSONObject(s)
        return AppData(
            o.getJSONArray("projects").map { p ->
                Project(
                    p.getString("id"), p.getString("name"), Material.valueOf(p.getString("material")),
                    LengthUnit.valueOf(p.getString("unit")), p.getLong("kerf"), p.getLong("trim"),
                    p.getJSONArray("stock").map {
                        Stock(
                            it.getString("id"), it.getString("name"), it.getLong("l"), it.getLong("w"),
                            if (it.has("qty")) it.getInt("qty") else null,
                            if (it.has("price")) it.getDouble("price") else null,
                            if (it.has("bin")) it.getString("bin") else null,
                        )
                    },
                    p.getJSONArray("parts").map {
                        Part(it.getString("id"), it.getString("name"), it.getLong("l"), it.getLong("w"),
                            it.getInt("qty"), it.getBoolean("rot"))
                    },
                    p.getBoolean("finished"), p.getLong("updated"),
                )
            },
            o.getJSONArray("offcuts").map {
                Offcut(it.getString("id"), Material.valueOf(it.getString("material")), it.getString("label"),
                    it.getLong("l"), it.getLong("w"), if (it.has("from")) it.getString("from") else null)
            },
        )
    }

    private fun <T> List<T>.arr(f: (T) -> JSONObject) = JSONArray().also { a -> forEach { a.put(f(it)) } }
    private fun <T> JSONArray.map(f: (JSONObject) -> T) = (0 until length()).map { f(getJSONObject(it)) }
}
