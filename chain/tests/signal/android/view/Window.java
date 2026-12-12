package android.view;

public final class Window {
    private final ViewGroup root = new ViewGroup();
    private final WindowManager.LayoutParams attributes = new WindowManager.LayoutParams();
    public int writes;
    private int top = 7, bottom = 9;
    private final View decor = new View(null);
    public View getDecorView() { return decor; }
    public int getStatusBarColor() { return top; }
    public int getNavigationBarColor() { return bottom; }
    public void setStatusBarColor(int color) { top = color; }
    public void setNavigationBarColor(int color) { bottom = color; }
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
