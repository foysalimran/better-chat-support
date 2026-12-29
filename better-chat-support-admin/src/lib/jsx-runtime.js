/**
 * react/jsx-runtime on top of the React that WordPress loads.
 *
 * The admin app uses WordPress's own React (script handles `react` and
 * `react-dom`) instead of bundling a copy. WordPress only ships
 * `react-jsx-runtime` from 6.6, and this plugin supports 6.2, so our JSX and
 * the JSX inside our dependencies compile to these few lines instead.
 * `key` comes in as its own argument; createElement wants it in the props.
 *
 * @since 3.1.2
 */
import { createElement, Fragment } from "react";

export { Fragment };

export function jsx(type, props, key) {
  return createElement(type, key === undefined ? props : { ...props, key });
}

export const jsxs = jsx;
export const jsxDEV = jsx;
