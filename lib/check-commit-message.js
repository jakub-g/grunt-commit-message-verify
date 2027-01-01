// Grunt exposes some colors via npm "colors" package on String.prototype,
// but if someone just imports this JS file without Grunt, they'll be unavailable
var hasColors = (typeof String.prototype.cyan !== "undefined");

module.exports = {
    /**
     * Performs the checks as specified in the cfg. Returns report of the checks
     * @param {String} sMsg commit message under test
     * @param {Object} cfg
     * @return {Object} { errors : Array, someRegexFailed : Boolean }
     */
    performChecks : function (sMsg, cfg) {
        cfg = this.__normalizeCfg(cfg);
        var asMsg = sMsg.split("\n");
        var errors = [];

        for (var regexName in cfg.regexes) {
            var regexObj = cfg.regexes[regexName];
            this.checkRegex(sMsg, regexObj, regexName, errors);
        }
        var someRegexFailed = (errors.length > 0);

        this.checkMaxLineLength(asMsg, cfg.maxLineLength, errors, cfg.skipCheckAfterIndent);

        this.checkLength(asMsg[0], {
            min : cfg.minFirstLineLength,
            max : cfg.maxFirstLineLength,
            ignoreTrailingWhitespace : true
        }, "The first line of commit message", errors);

        this.checkLength(sMsg, {
            min : cfg.minLength,
            max : cfg.maxLength
        }, "The commit message", errors);

        this.checkSecondLineEmpty(asMsg, cfg.forceSecondLineEmpty, errors);

        return {
            errors : errors,
            someRegexFailed : someRegexFailed
        };
    },

    /**
     * Normalizes the config, in-place, and returns it.
     * @param {Object} cfg
     */
    __normalizeCfg : function (cfg) {
        cfg = cfg || {};

        cfg.regexes = cfg.regexes || [];
        cfg.minLength = cfg.minLength || 0;
        cfg.maxLength = cfg.maxLength || 0;

        cfg.minFirstLineLength = cfg.minFirstLineLength || 0;
        cfg.maxFirstLineLength = cfg.maxFirstLineLength || 0;

        cfg.maxLineLength = cfg.maxLineLength || 0;

        cfg.skipCheckAfterIndent = cfg.skipCheckAfterIndent || false;
        cfg.forceSecondLineEmpty = cfg.forceSecondLineEmpty || false;

        return cfg;
    },

    /**
     * Checks is $str has length between oLen.min and oLen.max.<br>
     * If $str is a version update commit (like 1.2.3, v4.5.6) the check is not performed.<br>
     * In case of failure, pushes the failure message to $errors1
     * @param {String} sMsg
     * @param {Object} oLen {min:Integer, max:Integer}; pass null / empty object to skip the checks
     * @param {String} errorMsgStart
     * @param {Array} errors
     * @return {Boolean} true if test passed
     */
    checkLength : function (str, oLen, errorMsgStart, errors) {
        oLen = oLen || {};
        iMinLen = oLen.min || 0;
        iMaxLen = oLen.max || 0;

        if (iMaxLen > 0 && iMinLen > 0 && iMinLen > iMaxLen) {
            errors.push("Misconfiguration: minlen > maxlen! Check your settings!");
            return false;
        }

        if (/^v?\d+\.\d+\.\d+/.test(str)) {
            // version update commits are exempted from checks
            return true;
        }

        var strlen = str.length;
        var tooShort = (iMinLen > 0 && strlen < iMinLen);
        var maxCheckLength = oLen.ignoreTrailingWhitespace ? str.replace(/\s+$/, "").length : strlen;
        var tooLong = !tooShort && (iMaxLen > 0 && maxCheckLength > iMaxLen);

        if (tooShort || tooLong) {
            var p1 = tooShort ? "short" : "long";
            var p2 = tooShort ? ("least " + iMinLen) : ("most " + iMaxLen);
            var errMsg = errorMsgStart + " is too " + p1 + ", should be at " + p2 + " chars but it is " + (tooShort ? strlen : maxCheckLength);
            errors.push(errMsg);
            return false;
        }
        return true;
    },

    /**
     * Checks if each line of the commit message is no longer than limit.<br>
     * In case of failure, pushes the failure message to $errors
     * @param {Array<String>} asMsg
     * @param {Integer} iMaxLen Pass zero/null to skip the check
     * @param {Array} errors
     * @param {Boolean} skipCheckAfterIndent [default false] if true, lines starting with tab or two spaces won't be checked for length
     * @return {Boolean} true if test passed
     */
    checkMaxLineLength : function (asMsg, iMaxLen, errors, skipCheckAfterIndent) {
        skipCheckAfterIndent = skipCheckAfterIndent || false;
        iMaxLen = iMaxLen || 0;
        if (iMaxLen <= 0) {
            return true;
        }

        var sLongestLine = asMsg.reduce(function (prev, curr, idx, arr) {
            // Do not take lines starting with two spaces/tab into account if user asked for that
            // Empty string is passed as second param to reduce to make sure matching line won't win
            if (skipCheckAfterIndent && curr.match(/^(  |\t)/)) {
                return prev;
            }
            curr = curr.replace(/\s+$/, "");
            return prev.length > curr.length ? prev : curr;
        }, "");

        if (sLongestLine.length > iMaxLen) {
            var errMsg = "The commit message has some very long lines. The longest line has " + sLongestLine.length
                    + " chars while max. " + iMaxLen + " are allowed.\nSplit your message with newlines.";
            errors.push(errMsg);
            return false;
        }
        return true;
    },

    /**
     * Checks if second line of the commit message, if present, is empty.<br>
     * In case of failure, pushes the failure message to $errors
     * @param {Array<String>} asMsg
     * @param {Boolean} bForceSecondLineEmpty if true, performs the check
     * @param {Array} errors
     * @return {Boolean} true if test passed
     */
    checkSecondLineEmpty : function (asMsg, bForceSecondLineEmpty, errors) {
        asMsg = asMsg || [];
        if (bForceSecondLineEmpty) {
            var secondLine = asMsg[1] || "";
            if (secondLine.length > 0) {
                errors.push("Second line of the commit message should be empty but it contains: " + asMsg[1]);
                return false;
            }
        }
        return true;
    },

    /**
     * @param {String} sMsg
     * @param {Object|RegExp} regexObj either {regex:.., explanation:""} or pure regex
     * @param {String} regexName
     * @param {Array} errors
     */
    checkRegex : function (sMsg, regexObj, regexName, errors) {
        var regex = (regexObj instanceof RegExp) ? regexObj : regexObj.regex;
        var explanation = regexObj.explanation || "";

        var ok = regex.test(sMsg);
        if (!ok) {
            var rs = regex.toString();

            var err = "The regex '" + regexName + "' failed on the commit message.\n" + explanation + "\n"
                    + "Failed regex: " + (hasColors ? rs.cyan : rs);
            errors.push(err);
        }
        return ok;
    }
};
