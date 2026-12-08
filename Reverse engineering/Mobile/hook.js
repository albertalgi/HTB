Java.perform(function () {
    var c = Java.use("sg.vantagepoint.a.c");

    //INIT: Root checks
    c["a"].implementation = function () {
        console.log(`c.a is called`);
        let result = this["a"]();
        console.log(`c.a result=${result}`);
        return false;
    };

    c["b"].implementation = function () {
        console.log(`c.b is called`);
        let result = this["b"]();
        console.log(`c.b result=${result}`);
        return false;
    };

    c["c"].implementation = function () {
        console.log(`c.c is called`);
        let result = this["c"]();
        console.log(`c.c result=${result}`);
        return false;
    };
    // END: Root checks

    // INIT: Debug check
    var b = Java.use("sg.vantagepoint.a.b");
    b["a"].implementation = function (context) {
        console.log(`b.a is called: context=${context}`);
        let result = this["a"](context);
        console.log(`b.a result=${result}`);
        return false;
    };
    // END Debug checks

    //INIT secret string decryption
    var a = Java.use("sg.vantagepoint.a.a");
    a["a"].implementation = function (bArr, bArr2) {
        console.log(`a.a is called: bArr=${bArr}, bArr2=${bArr2}`);
        let result = this["a"](bArr, bArr2);
        console.log(`a.a result=${result}`);
        return result;
    };
    //END secret string decryption
});