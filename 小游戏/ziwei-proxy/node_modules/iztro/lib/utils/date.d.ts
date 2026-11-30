/**
 * 在历法转换和安星之前统一处理晚子时；返回的早子时索引避免下游重复进日。
 * 使用底层历法进日，保持跨月、跨年及历史历法切换的规则一致。
 * @internal
 */
export declare const normalizeDayBoundary: (date: string | Date, timeIndex: number) => {
    solarDate: string;
    timeIndex: number;
};
