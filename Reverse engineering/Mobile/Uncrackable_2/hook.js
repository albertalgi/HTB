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