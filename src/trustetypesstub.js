/**
 * Trusted Types policy provider for list.js.
 *
 * Exposes a `getPolicy` factory that returns a Trusted Types-style policy. The
 * policy's `createHTML` runs incoming markup through DOMPurify before it is
 * handed to a DOM sink, so the output is safe to assign to `innerHTML` under an
 * enforced `require-trusted-types-for 'script'` CSP.
 *
 * Table workaround: DOMPurify parses input as a standalone document, and the
 * HTML parser discards table-row/cell fragments (`<tr>`, `<td>`) that are not
 * inside a `<table>`. To preserve such fragments, `preTableHack` wraps them in
 * a minimal `<table><tbody>` shell before sanitizing; `createHTML` then reads
 * the sanitized fragment back out of the parsed DOM via the recorded selector.
 */

import { default as DOMPurify } from "dompurify";

const dp = DOMPurify();

const startsWithTd = /^\s*<td\b[^>]*>/i
const startsWithTr = /^\s*<tr\b[^>]*>/i

/**
 * Wraps standalone table fragments in a `<table><tbody>` shell so DOMPurify does
 * not discard them, and records how to unwrap the result afterwards.
 *
 * @param {string} input - The raw HTML string to sanitize.
 * @returns {{use: boolean, output: string, selector?: string}} Wrapped output
 *   and, when wrapping was applied (`use === true`), the CSS selector that
 *   locates the wrapper element whose `innerHTML` is the original fragment.
 */
function preTableHack(input) {
  if (input && typeof input === 'string') {
    if (startsWithTr.test(input)) {
      return { use: true, output: '<table><tbody>' + input + '</tbody></table>', selector: 'tbody' }
    }
    if (startsWithTd.test(input)) {
      return { use: true, output: '<table><tbody><tr>' + input + '</tr></tbody></table>', selector: 'tbody > tr' }
    }
  }
  return { use: false, output: input }
}

/**
 * Default policy used when the caller does not supply its own. `createHTML`
 * sanitizes input via DOMPurify (with the table workaround); the script hooks
 * pass values through unchanged.
 */
const defaultPolicy = {
  createHTML: (html) => {
    const wrap = preTableHack(html);
    if (!wrap.use) {
      return dp.sanitize(html);
    }
    const body = dp.sanitize(wrap.output, { RETURN_DOM: true });
    const node = body.querySelector(wrap.selector);
    return node ? node.innerHTML : '';
  },
  createScript: (s) => s,
  createScriptURL: (s) => s
}

/**
 * Returns the Trusted Types policy to use.
 *
 * @param {{policy?: {createHTML?: Function}}} options - When `options.policy`
 *   provides a `createHTML` function, that policy is used; otherwise the
 *   built-in {@link defaultPolicy} is returned.
 * @returns {object} The selected policy.
 */
export default function getPolicy(options) {
  if (options && options.policy && typeof options.policy.createHTML === 'function') {
    return options.policy;
  } else {
    return defaultPolicy;
  }
}