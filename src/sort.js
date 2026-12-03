import { default as naturalSort } from 'string-natural-compare'

export default function (items, column, options) {
  options = options || {}
  let sortFunction = options.sortFunction || undefined
  let order = options.order || 'asc'
  let alphabet = options.alphabet || undefined
  let insensitive = options.insensitive !== undefined ? options.insensitive : true
  let caseSensitive = insensitive === false
  let multi = order === 'desc' ? -1 : 1

  if (sortFunction) {
    return items.sort(function (itemA, itemB) {
      return (
        sortFunction(itemA, itemB, {
          valueName: column,
          alphabet: alphabet,
          caseSensitive: caseSensitive,
        }) * multi
      )
    })
  } else {
    let compareOptions = { caseInsensitive: !caseSensitive || !!alphabet, alphabet: alphabet }
    items.sort(function (itemA, itemB) {
      let result = naturalSort('' + itemA.values()[column], '' + itemB.values()[column], compareOptions)
      return alphabet ? result : result * multi
    })
    if (alphabet && order === 'desc') {
      items.reverse()
    }
    return items
  }
}