# MINI X — GitHub Actions APK & Google Sign-In (SHA-1) Setup

## 1. GitHub Actions kaise chalega?
1. Is project ko GitHub par push/sync karein (ab `.github/workflows/build-apk.yml` add ho gaya hai).
2. GitHub repo → **Actions** tab open karein.
3. Workflow **"Build MINI X Android APK"** automatically start hoga (ya left side me select karke **Run workflow** dabayein).
4. Build complete hone par aapko 2 artifacts milenge:
   - **`MINI-X-APK`** — installable Android `.apk`
   - **`MINI-X-SHA1-FINGERPRINT`** — **`SHA-1`** aur **`SHA-256`** (yeh Actions summary page par bhi seedha dikhega!)

## 2. Firebase me SHA-1 add karein (Google Sign-In ke liye)
1. [Firebase Console](https://console.firebase.google.com/) me apna project **`gen-lang-client-0287372502`** kholein.
2. **Project Settings** → **Your apps** → **Add app** → **Android** select karein.
3. Yeh exact details dalein:
   - **Android package name:** `com.minix.rewards`
   - **App nickname:** `MINI X`
   - **Debug signing certificate SHA-1:** GitHub Actions Summary se **`SHA-1`** paste karein.
   - *(Register karne ke baad **Add fingerprint** par click karke **`SHA-256`** bhi add kar dein.)*
4. **`google-services.json`** download karein — copy-paste karne ki zaroorat nahi!
5. Apna GitHub repo kholein → **Add file → Upload files** → downloaded **`google-services.json`** file upload karke **Commit changes** dabayein.
   *(Workflow automatically repo root se `google-services.json` utha kar APK me jod dega. Optional: aap `GOOGLE_SERVICES_JSON` Secret bhi use kar sakte hain.)*

> **Important (Permanent SHA-1):** Agar bina keystore secret ke debug APK banate hain toh har fresh GitHub runner par naya random debug SHA-1 ban sakta hai. Permanent same SHA-1 ke liye apna keystore ek baar generate karke yeh 4 GitHub Secrets add karein:
> - `ANDROID_KEYSTORE_BASE64`
> - `ANDROID_KEYSTORE_PASSWORD`
> - `ANDROID_KEY_ALIAS`
> - `ANDROID_KEY_PASSWORD`
>
> Keystore banane ka command:
> ```bash
> keytool -genkeypair -v -keystore minix-release.keystore -alias minix -keyalg RSA -keysize 2048 -validity 10000
> base64 -w 0 minix-release.keystore > keystore_base64.txt
> ```

## 3. Google Sign-In APK ke andar
Normal WebView APK me Google popup login (`signInWithPopup`) block hota hai. Best option:
- Published HTTPS URL se **TWA / PWABuilder** APK banayein (jisme Chrome khud render karta hai — `Continue with Google` turant kaam karta hai aur `assetlinks.json` me wahi SHA-1 dalta hai), **OR**
- Capacitor APK me native `@capacitor-firebase/authentication` plugin add karein (`google-services.json` + upar wala `SHA-1`).
