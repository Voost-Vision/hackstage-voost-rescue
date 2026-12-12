package android.content;

import java.util.HashMap;
import java.util.Map;

public class SharedPreferences {
    private final Map<String, Object> values = new HashMap<>();
    public int getInt(String key, int fallback) { return (int) values.getOrDefault(key, fallback); }
    public boolean getBoolean(String key, boolean fallback) { return (boolean) values.getOrDefault(key, fallback); }
    public String getString(String key, String fallback) { return (String) values.getOrDefault(key, fallback); }
    public Editor edit() { return new Editor(); }

    public class Editor {
        private final Map<String, Object> changes = new HashMap<>();
        public Editor putInt(String key, int value) { changes.put(key, value); return this; }
        public Editor putBoolean(String key, boolean value) { changes.put(key, value); return this; }
        public Editor putString(String key, String value) { changes.put(key, value); return this; }
        public void apply() { values.putAll(changes); }
    }
}
