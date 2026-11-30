"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeDayBoundary = void 0;
var lunar_lite_1 = require("lunar-lite");
var lunar_typescript_1 = require("lunar-typescript");
var config_1 = require("../astro/config");
var validation_1 = require("./validation");
/**
 * 在历法转换和安星之前统一处理晚子时；返回的早子时索引避免下游重复进日。
 * 使用底层历法进日，保持跨月、跨年及历史历法切换的规则一致。
 * @internal
 */
var normalizeDayBoundary = function (date, timeIndex) {
    var solarDate = typeof date === 'string' ? date : (0, lunar_lite_1.normalizeDateStr)(date).slice(0, 3).join('-');
    if (timeIndex !== 12)
        return { solarDate: solarDate, timeIndex: timeIndex };
    if ((0, config_1.getConfig)().dayDivide === 'current')
        return { solarDate: solarDate, timeIndex: 0 };
    var _a = (0, lunar_lite_1.normalizeDateStr)(date), year = _a[0], month = _a[1], day = _a[2];
    var nextDate = lunar_typescript_1.Solar.fromYmd(year, month, day).next(1).toYmd();
    (0, validation_1.validateDate)(nextDate);
    return { solarDate: nextDate, timeIndex: 0 };
};
exports.normalizeDayBoundary = normalizeDayBoundary;
