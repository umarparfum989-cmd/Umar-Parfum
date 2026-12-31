package kg.umarparfum.app;

import android.content.Intent;
import com.google.androidbrowserhelper.trusted.LauncherActivity;
import com.google.androidbrowserhelper.trusted.TwaLauncher;

/** Chrome bo'lsa, ilova doim Chrome orqali ochiladi: Samsung brauzeri qorong'i rejimda sayt ranglarini buzadi. */
public class Ochilish extends LauncherActivity {
    private static final String CHROME = "com.android.chrome";

    @Override
    protected TwaLauncher createTwaLauncher() {
        Intent service = new Intent("android.support.customtabs.action.CustomTabsService").setPackage(CHROME);
        boolean chrome = !getPackageManager().queryIntentServices(service, 0).isEmpty();
        return chrome ? new TwaLauncher(this, CHROME, getTaskId()) : super.createTwaLauncher();
    }
}
