package android.content;

public abstract class Context {
    public Context getApplicationContext() { return this; }
    public abstract Object getSystemService(String service);
}
