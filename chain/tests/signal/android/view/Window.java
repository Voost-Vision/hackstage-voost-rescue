package android.view;

public final class Window {
    private final ViewGroup root = new ViewGroup();
    private final WindowManager.LayoutParams attributes = new WindowManager.LayoutParams();
    public int writes;
    public WindowManager.LayoutParams getAttributes() { return attributes; }
    public void setAttributes(WindowManager.LayoutParams params) {
        assert params == attributes;
        writes++;
    }
    public void addContentView(View view, ViewGroup.LayoutParams params) {
        assert view.parent == null;
        view.parent = root;
    }
}
