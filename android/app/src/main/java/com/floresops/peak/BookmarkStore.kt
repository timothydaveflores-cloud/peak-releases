package com.floresops.peak

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

data class PeakBookmark(val title: String, val url: String)

object BookmarkStore {
    private const val PREFS = "peak_android_prefs"
    private const val KEY_BOOKMARKS = "bookmarks_v1"

    fun load(context: Context): MutableList<PeakBookmark> {
        val raw = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getString(KEY_BOOKMARKS, "[]") ?: "[]"
        val out = mutableListOf<PeakBookmark>()
        try {
            val arr = JSONArray(raw)
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                val url = obj.optString("url", "")
                val title = obj.optString("title", url)
                if (url.startsWith("http://") || url.startsWith("https://")) {
                    out.add(PeakBookmark(title.ifBlank { url }, url))
                }
            }
        } catch (_: Exception) {
            // ignore corrupted prefs
        }
        return out
    }

    fun save(context: Context, list: List<PeakBookmark>) {
        val arr = JSONArray()
        for (item in list.take(200)) {
            val obj = JSONObject()
            obj.put("title", item.title)
            obj.put("url", item.url)
            arr.put(obj)
        }
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_BOOKMARKS, arr.toString())
            .apply()
    }
}
