package org.json;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.StringJoiner;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

// Only the flat strings and integers used by TraceLog v1. The Node tests
// independently parse the exported bytes with JSON.parse.
public final class JSONObject {
    private static final Pattern FIELD = Pattern.compile("\"(\\w+)\":(?:\"([^\"\\\\]*)\"|(-?\\d+))([,}])");
    private final Map<String, Object> values = new LinkedHashMap<>();

    public JSONObject() {}

    public JSONObject(String line) throws JSONException {
        if (!line.startsWith("{") || !line.endsWith("}")) throw new JSONException("Rând incomplet");
        Matcher field = FIELD.matcher(line);
        int pos = 1;
        while (pos < line.length()) {
            if (!field.region(pos, line.length()).lookingAt()) throw new JSONException("Câmp invalid");
            pos = field.end();
            if (field.group(4).equals("}") != (pos == line.length())) throw new JSONException("Separator invalid");
            values.put(field.group(1), field.group(2) != null ? field.group(2) : Long.valueOf(field.group(3)));
        }
    }

    public JSONObject put(String name, Object value) throws JSONException {
        if (!(value instanceof String || value instanceof Number)) throw new JSONException(name);
        values.put(name, value);
        return this;
    }

    public String getString(String name) throws JSONException {
        if (!values.containsKey(name)) throw new JSONException(name);
        return values.get(name).toString();
    }

    public long getLong(String name) throws JSONException { return Long.parseLong(getString(name)); }
    public int getInt(String name) throws JSONException { return Integer.parseInt(getString(name)); }

    @Override public String toString() {
        StringJoiner row = new StringJoiner(",", "{", "}");
        values.forEach((name, value) -> {
            String s = value.toString();
            if (value instanceof String) s = "\"" + s.replace("\\", "\\\\").replace("\"", "\\\"") + "\"";
            row.add("\"" + name + "\":" + s);
        });
        return row.toString();
    }
}
