var assert = require("assert");
var checker = require("./lib/check-commit-message");

function check(message, options) {
    return checker.performChecks(message, options || { maxLineLength : 4 }).errors;
}

assert.deepStrictEqual(check("abcd  \t\r\n\nbody \t"), []);
assert.deepStrictEqual(check("abcd  \r\n", { maxFirstLineLength : 4 }), []);
assert.deepStrictEqual(check("ok\n\n\tindented  ", { maxLineLength : 4, skipCheckAfterIndent : true }), []);
assert.strictEqual(check("ok\n\n abcd ").length, 1);
assert.strictEqual(check("ok\n\nab cd ")[0].indexOf("5 chars") > -1, true);
assert.strictEqual(check("abcde \t", { maxFirstLineLength : 4 }).length, 1);
assert.strictEqual(check("abcd ", { maxLength : 4 }).length, 1);
