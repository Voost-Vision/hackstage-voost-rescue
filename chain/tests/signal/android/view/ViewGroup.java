package android.view;

public final class ViewGroup {
    public static final class LayoutParams {
        public static final int MATCH_PARENT = -1;
        public LayoutParams(int width, int height) {
            assert width == MATCH_PARENT && height == MATCH_PARENT;
        }
    }
    public void removeView(View view) {
        assert view.parent == this;
        view.parent = null;
    }
}
