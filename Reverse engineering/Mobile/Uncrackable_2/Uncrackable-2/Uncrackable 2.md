# OWASP UnCrackable Level 2: Reverse Engineering Write-up

> [!NOTE]
> **Goal:** bypass the root and debugger detection of the OWASP MASTG *UnCrackable Level 2* Android crackme and recover the secret string it expects.
>
> **Result:** the secret string is `Thanks for all the fish`.

## Summary

| Step | Technique                          | Outcome                                                                                                                    |
| ---- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| 1    | Dynamic analysis (HTTP Toolkit)    | "Root detected!" popup on startup; dismissing it exits the app. No network traffic observed.                               |
| 2    | Static analysis (JADX)             | `MainActivity` loads the native library `libfoo.so`; Java root checks (`b.a`, `b.b`, `b.c`) and debug check (`a.a`) found. |
| 3    | Java hooks (Frida)                 | Root and debug checks forced to return `false`; the app starts normally and accepts input.                                 |
| 4    | Native analysis (apktool + Ghidra) | `CodeCheck.bar` in `libfoo.so` compares the input with the hardcoded string `Thanks for all the fish`.                     |
| 5    | Native hook (Frida `Interceptor`)  | Return value of `bar` (offset `0xdac`) forced to `1`; any input is accepted as the correct secret.                         |


## Artifacts

| File                   | Package                 | SHA256                                                             |
| ---------------------- | ----------------------- | ------------------------------------------------------------------ |
| UnCrackable-Level2.apk | owasp.mstg.uncrackable2 | `4c7980ef1f6cc29508f38417c2a5b5b7721eeb4a3d7f00a0c1a08f5192fa6ddd` |

## Environment

### Device

| Device | OS | Build number |
| ------ | -- | ------------ |
| Xiaomi Mi A1 (rooted with Magisk) | Android 9 | `PKQ1.180917.001.V10.0.24.0.PDHMIXM` |

### Tools

| Name         | Version | Purpose                    |
| ------------ | ------- | -------------------------- |
| Magisk       | 30.7    | Root                       |
| HTTP Toolkit | 1.26.1  | Network traffic inspection |
| Frida        | 16.7.19 | Dynamic instrumentation    |
| JADX         | 1.5.6   | Java decompilation         |
| Ghidra       | 12.1.2  | Native library analysis    |
## Investigation

### 1. Dynamic analysis
The application shows an error popup right after starting up. In the background, an input text area can be seen, where the app expects a secret string that is not known.
![](Pasted%20image%2020261209183359.png)
When the popup is closed, the app exits. No suspicious network logs were generated from the application.
![](Pasted%20image%2020261209183458.png)
### 2. Static analysis
Since the APK is provided, let's analyze it with JADX. Once loaded, the app entry point is found.
![](Pasted%20image%2020261209183830.png)
Analyzing the entry point, which is called MainActivity, shows that a custom native library is loaded when the activity is used (static clause). It also has the same root and debug checks as the Uncrackable 1 challenge.
![](Pasted%20image%2020261209184204.png)
Root checks:
![](Pasted%20image%2020261209184612.png)
Debug check:
![](Pasted%20image%2020261209184637.png)
### 3. Bypassing root and debug detection with Frida
As seen in the static analysis section, the app uses the same Java-layer root and debug checks as the Uncrackable 1 challenge. The same hook script will be adapted and used. Once the environment checks are bypassed, no error popup is displayed and we can now test the expected secret string.
![](Pasted%20image%2020261209184952.png)
If a random string is entered in the text area, a popup with an error message is shown.
![](Pasted%20image%2020261209185139.png)
### 4. Recovering the secret string
Just like the Uncrackable 1 challenge, the app has a function that checks the input string against the actual secret string.
![](Pasted%20image%2020261209185342.png)
The difference is that it carries out the actual comparison in the native layer in the already spotted libfoo.so native library. Since the native function is wrapped in a Java function that returns a boolean, this could be bypassed just by hooking the Java function to force a "true" value. However, for the sake of the challenge, the native layer will be analyzed first using Ghidra.![](Pasted%20image%2020261209185431.png)
### 4.1 Analyzing the native library `libfoo.so`
To get the native library, *apktool* was used with the command:

```
apktool d UnCrackable-Level2.apk
```

Once retrieved and loaded in Ghidra using the default analysis options, the native "bar" function is found, named with the typical Java_\<packagename>_\<Class>_\<MethodName> pattern. The suspicious `Thanks for all the fish` string is spotted.
![](Pasted%20image%2020261209190614.png)

Applying the JNIEnv type to the first parameter of the function:![](Pasted%20image%2020261209192928.png)
In the previous figure it can be observed that the spotted string is copied to the *local_50* variable which is then compared with the byte array received from the Java layer (param3).

When the spotted string is entered in the text box, the app shows a success popup.
![](Pasted%20image%2020261209193219.png)

However, let's try to force the return value of the native function to true regardless of the input string using Frida. The hooked address is `0xdac` as it is the address where the `bar` function starts.
![](Pasted%20image%2020261209200221.png)
## Frida script (`hook.js`)

Full source: [`hook.js`](../hook.js)


| Hooked method                           | Purpose                       | Behaviour                                                                                     |
| --------------------------------------- | ----------------------------- | --------------------------------------------------------------------------------------------- |
| `sg.vantagepoint.a.b.a()`               | Root check: `su` in `PATH`    | Logs the original result and returns `false`                                                  |
| `sg.vantagepoint.a.b.b()`               | Root check: `test-keys` build | Logs the original result and returns `false`                                                  |
| `sg.vantagepoint.a.b.c()`               | Root check: known root files  | Logs the original result and returns `false`                                                  |
| `sg.vantagepoint.a.a.a(Context)`        | Debug check: debuggable flag  | Logs the original result and returns `false`                                                  |
| `CodeCheck.bar` (`libfoo.so` + `0xdac`) | Native secret comparison      | Attached by calling `hookOffset()` from the Frida REPL; forces the return value to `1` (true) |


```javascript
Java.perform(function () {
    var c = Java.use("sg.vantagepoint.a.b");

    //INIT: Root checks
    c["a"].implementation = function () {
        console.log(`b.a is called`);
        let result = this["a"]();
        console.log(`b.a result=${result}`);
        return false;
    };

    c["b"].implementation = function () {
        console.log(`b.b is called`);
        let result = this["b"]();
        console.log(`b.b result=${result}`);
        return false;
    };

    c["c"].implementation = function () {
        console.log(`b.c is called`);
        let result = this["c"]();
        console.log(`b.c result=${result}`);
        return false;
    };
    // END: Root checks

    // INIT: Debug check
    var b = Java.use("sg.vantagepoint.a.a");
    b["a"].implementation = function (context) {
        console.log(`a.a is called: context=${context}`);
        let result = this["a"](context);
        console.log(`a.a result=${result}`);
        return false;
    };
    // END Debug checks
});

// Native hook
const LIB = 'libfoo.so';

function hookOffset() {
    const base = Module.findBaseAddress(LIB);
    console.log("Baseaddress: " + base);
    var offset = ptr(0xdac);
    if (base === null) { console.log('module base not found'); return; }
    const addr = base.add(offset);
    console.log("Hooking native address: " + addr);

    Interceptor.attach(addr, {
        onEnter(args) {
            console.log("onEnter...");
        },
        onLeave(retval) {
            console.log("Forcing response to true...");
            retval.replace(ptr(1));
        }
    });
}
```