import i18next from 'i18next';
import { Language } from '../data/types';
/**
 * 设置全局默认输出语言，初始为 zh-CN。
 * 排盘及日期辅助方法显式传入的 language 参数优先。
 * 已有星盘及其后续查询保留生成时的语言。
 *
 * @param language 需要设置的语言
 */
export declare const setLanguage: (language: Language) => void;
/** 获取全局默认语言，不受当前同步计算上下文影响。@internal */
export declare const getGlobalLanguage: () => Language;
/**
 * 获取当前同步计算使用的语言；在计算上下文之外返回全局语言。
 *
 * @version 2.6.2
 */
export declare const getLanguage: () => Language;
/**
 * 同步计算期间使用指定语言，不改变其他调用的语言。
 *
 * @internal
 * @version 2.6.2
 * @param language 当前计算使用的语言
 * @param calculate 同步计算方法
 */
export declare const withLanguage: <T>(language: Language, calculate: () => T) => T;
/**
 * 输出国际化文本。
 *
 * @param str 待翻译的字符串
 * @returns 翻译后的字符串
 */
export declare const t: <T>(str: string, options?: Record<string, string | number>) => T;
/**
 * kot(Key of Translation).
 *
 * 通过翻译文本反查Key的值，用于各种计算。
 * 若没有找到则会返回Value本身。
 *
 * @param value 翻译后的字符串
 * @returns 翻译文本的Key值
 */
export declare const kot: <T>(value: string, k?: string) => T;
export * from './types';
export default i18next;
