package th.coffeesukjai.slipverify;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.security.SecureRandom;
import java.util.Locale;
import java.util.UUID;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.Mac;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/** Per-device credential stored through the Android Keystore. */
public final class DeviceAuth {
    private static final String KEYSTORE = "AndroidKeyStore";
    private static final String KEY_ALIAS = "payvox_device_secret_key";
    private static final String PREF_DEVICE_ID = "notify_device_id";
    private static final String PREF_SECRET = "notify_device_secret";
    private static final String HMAC = "HmacSHA256";
    private static final String AES = "AES/GCM/NoPadding";

    private DeviceAuth() {}

    public static String deviceId(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(AppConfig.PREFS, Context.MODE_PRIVATE);
        String value = prefs.getString(PREF_DEVICE_ID, "");
        if (value == null || value.length() == 0) {
            value = UUID.randomUUID().toString().replace("-", "");
            prefs.edit().putString(PREF_DEVICE_ID, value).apply();
        }
        return value;
    }

    public static String secret(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(AppConfig.PREFS, Context.MODE_PRIVATE);
        String stored = prefs.getString(PREF_SECRET, "");
        if (stored != null && stored.length() > 0) {
            try {
                return decrypt(stored);
            } catch (Exception ignored) {
                prefs.edit().remove(PREF_SECRET).apply();
            }
        }

        byte[] raw = new byte[32];
        new SecureRandom().nextBytes(raw);
        String value = hex(raw);
        try {
            prefs.edit().putString(PREF_SECRET, encrypt(value)).apply();
        } catch (Exception error) {
            throw new IllegalStateException("ไม่สามารถเก็บ credential ของอุปกรณ์ได้", error);
        }
        return value;
    }

    public static String nonce() {
        byte[] raw = new byte[16];
        new SecureRandom().nextBytes(raw);
        return hex(raw);
    }

    public static String signature(String secret, String deviceId, long timestamp,
                                   String nonce, double amount, String ref, boolean dryRun) {
        String canonical = deviceId + "\n" + timestamp + "\n" + nonce + "\n"
                + String.format(Locale.US, "%.2f", amount) + "\n"
                + (ref == null ? "" : ref.trim()) + "\n" + (dryRun ? "1" : "0");
        try {
            Mac mac = Mac.getInstance(HMAC);
            mac.init(new SecretKeySpec(hexBytes(secret), HMAC));
            return hex(mac.doFinal(canonical.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception error) {
            throw new IllegalStateException("สร้างลายเซ็นอุปกรณ์ไม่ได้", error);
        }
    }

    private static SecretKey key() throws Exception {
        KeyStore store = KeyStore.getInstance(KEYSTORE);
        store.load(null);
        if (!store.containsAlias(KEY_ALIAS)) {
            KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE);
            generator.init(new KeyGenParameterSpec.Builder(
                    KEY_ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setKeySize(256)
                    .build());
            generator.generateKey();
        }
        return ((SecretKey) store.getKey(KEY_ALIAS, null));
    }

    private static String encrypt(String value) throws Exception {
        Cipher cipher = Cipher.getInstance(AES);
        cipher.init(Cipher.ENCRYPT_MODE, key());
        byte[] encrypted = cipher.doFinal(value.getBytes(StandardCharsets.UTF_8));
        byte[] output = new byte[cipher.getIV().length + encrypted.length];
        System.arraycopy(cipher.getIV(), 0, output, 0, cipher.getIV().length);
        System.arraycopy(encrypted, 0, output, cipher.getIV().length, encrypted.length);
        return android.util.Base64.encodeToString(output, android.util.Base64.NO_WRAP);
    }

    private static String decrypt(String value) throws Exception {
        byte[] input = android.util.Base64.decode(value, android.util.Base64.NO_WRAP);
        byte[] iv = new byte[12];
        byte[] encrypted = new byte[input.length - iv.length];
        System.arraycopy(input, 0, iv, 0, iv.length);
        System.arraycopy(input, iv.length, encrypted, 0, encrypted.length);
        Cipher cipher = Cipher.getInstance(AES);
        cipher.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, iv));
        return new String(cipher.doFinal(encrypted), StandardCharsets.UTF_8);
    }

    private static String hex(byte[] bytes) {
        StringBuilder result = new StringBuilder(bytes.length * 2);
        for (byte value : bytes) result.append(String.format(Locale.US, "%02x", value & 0xff));
        return result.toString();
    }

    private static byte[] hexBytes(String value) {
        byte[] result = new byte[value.length() / 2];
        for (int i = 0; i < result.length; i++) {
            result[i] = (byte) Integer.parseInt(value.substring(i * 2, i * 2 + 2), 16);
        }
        return result;
    }
}
