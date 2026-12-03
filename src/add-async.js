/**
 * Creates an `addAsync` function bound to the given list. The returned function
 * adds large value sets in non-blocking batches so the UI stays responsive.
 *
 * @param {Object} list - The list instance to add items to.
 * @returns {Function} The `addAsync(values, callback, items)` function.
 */
export default function (list) {
  /**
   * Adds values to the list in batches of 50, yielding between batches via
   * `setTimeout` to avoid blocking the main thread. Once all values are added,
   * the list is updated and the callback is invoked with every added item.
   *
   * @param {Array} values - The values to add (consumed in place via `splice`).
   * @param {Function} callback - Called with the array of all added items when done.
   * @param {Array} [items] - Accumulator of already-added items (used internally
   *   across recursive batches).
   */
  let addAsync = function (values, callback, items) {
    let valuesToAdd = values.splice(0, 50)
    items = items || []
    items = items.concat(list.add(valuesToAdd))
    if (values.length > 0) {
      setTimeout(function () {
        addAsync(values, callback, items)
      }, 1)
    } else {
      list.update()
      callback(items)
    }
  }
  return addAsync
}