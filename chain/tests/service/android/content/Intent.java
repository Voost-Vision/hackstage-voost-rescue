package android.content;

public class Intent {
    public static final int FLAG_ACTIVITY_SINGLE_TOP = 1;
    private String action;
    public Intent(Context context, Class<?> target) {}
    public Intent setAction(String value) { action = value; return this; }
    public String getAction() { return action; }
    public Intent addFlags(int flags) { return this; }
}
