import { default as getByClass } from './utils/get-by-class'
import { default as getAttribute } from './utils/get-attribute'
import { default as valueNamesUtils } from './utils/value-names'
import { default as getPolicy } from './trustetypesstub'

/**
 * Builds a blank template element from a source node by cloning it and emptying
 * every value slot, so it can later be filled with item data.
 *
 * The node is deep-cloned and its `id` removed. For each value name, the matching
 * slot is reset: `data` value names get empty `data-*` attributes, attribute value
 * names get their target attribute cleared, and class-based value names have their
 * child nodes removed via `replaceChildren()`.
 *
 * @param {Element} templateNode - The source element to clone into a clean template.
 * @param {Array} valueNames - The value-name definitions describing each slot.
 * @returns {Element} The cloned element with all value slots emptied.
 */
let createCleanTemplateItem = function (templateNode, valueNames) {
  let el = templateNode.cloneNode(true)
  el.removeAttribute('id')
  for (let i = 0, il = valueNames.length; i < il; i++) {
    let elm = undefined,
      valueName = valueNames[i]
    if (valueName.data) {
      for (let j = 0, jl = valueName.data.length; j < jl; j++) {
        el.setAttribute('data-' + valueName.data[j], '')
      }
    } else if (valueName.attr && valueName.name) {
      elm = getByClass(el, valueName.name, true)
      if (elm) {
        elm.setAttribute(valueName.attr, '')
      }
    } else {
      elm = getByClass(el, valueName, true)
      if (elm) {
        elm.replaceChildren()
      }
    }
  }
  return el
}

/**
 * Parses an HTML string into a single DOM element, sanitizing it through the
 * Trusted Types policy first. Strings containing a `<tr>` are parsed inside a
 * `<tbody>` so the row is preserved; other markup is parsed inside a `<div>`.
 *
 * @param {{createHTML: (html: string) => string}} policy - Trusted Types policy
 *   used to sanitize the markup before assigning it to `innerHTML`.
 * @param {string} itemHTML - The HTML string to parse.
 * @returns {Element|undefined} The first parsed element, or `undefined` when the
 *   input is not a string or contains no markup.
 */
let stringToDOMElement = function (policy, itemHTML) {
  if (typeof itemHTML !== 'string') return undefined
  if (/<tr[\s>]/g.exec(itemHTML)) {
    let tbody = document.createElement('tbody')
    tbody.innerHTML = policy.createHTML(itemHTML)
    return tbody.firstElementChild
  } else if (itemHTML.indexOf('<') !== -1) {
    let div = document.createElement('div')
    div.innerHTML = policy.createHTML(itemHTML)
    return div.firstElementChild
  }
  return undefined
}

let templater = {}

/**
 * Creates a template object used to render and read list items.
 *
 * Supports three template sources: a function (dynamic templates rendered per
 * value set), an HTML string or element id, or the first element child of
 * `parentEl`. Element-based templates are cloned and emptied once so each item
 * is rendered from a clean copy.
 *
 * @param {Object} [options] - Template configuration.
 * @param {Array} [options.valueNames] - The value-name definitions for each slot.
 * @param {Element} [options.parentEl] - The list container, used to derive a
 *   template when none is supplied.
 * @param {Function|string} [options.template] - A render function, an HTML string,
 *   or the id of a template element.
 * @returns {Object} A template object exposing `render`, `get`, `set`, `show`,
 *   `create`, `remove` and `clear`.
 * @throws {Error} When no template source can be resolved.
 */
templater.getTemplate = function (options) {
  options = options || {}
  let valueNames = options.valueNames || [];
  let parentEl = options.parentEl
  let template = options.template
  let policy = getPolicy(options);

  if (typeof template === 'function') {
    return {
      policy: policy,
      valueNames: valueNames,
      type: 'dynamic',
      render: function (values) {
        let item = template(values)
        return stringToDOMElement(this.policy, item)
      },
      get: get,
      set: set,
      show: show,
      create: create,
      remove: remove,
      clear: clear
    }
  }

  let itemSource
  if (typeof template === 'string') {
    if (template.indexOf('<') === -1) {
      itemSource = document.getElementById(template)
    } else {
      itemSource = stringToDOMElement(policy, template)
    }
  } else {
    let nodes = parentEl.childNodes
    for (let i = 0, il = nodes.length; i < il; i++) {
      // Only textnodes have a data attribute
      if (nodes[i].data === undefined) {
        itemSource = nodes[i].cloneNode(true)
        break
      }
    }
  }
  if (!itemSource)
    throw new Error("The list needs to have at least one item on init otherwise you'll have to add a template.")

  itemSource = createCleanTemplateItem(itemSource, valueNames)

  return {
    valueNames: valueNames,
    policy: policy,
    render: function (values) {
      let el = itemSource.cloneNode(true)
      this.set(el, values, valueNames)
      return el
    },
    get: get,
    set: set,
    show: show,
    create: create,
    remove: remove,
    clear: clear
  }
}


/**
 * Reads the current values out of a rendered item element.
 *
 * @param {Element} el - The item element to read from.
 * @param {Array} valueNames - The value-name definitions describing each slot.
 * @returns {Object} A map of value name to its current value (attribute, data
 *   attribute, or inner HTML, depending on the value-name type).
 */
function get(el, valueNames) {
  let values = {}
  let elm
  for (let i = 0, il = valueNames.length; i < il; i++) {
    let valueName = valueNames[i]
    if (valueName.data) {
      for (let j = 0, jl = valueName.data.length; j < jl; j++) {
        values[valueName.data[j]] = getAttribute(el, 'data-' + valueName.data[j])
      }
    } else if (valueName.attr && valueName.name) {
      elm = getByClass(el, valueName.name, true)
      values[valueName.name] = elm ? getAttribute(elm, valueName.attr) : ''
    } else {
      elm = getByClass(el, valueName, true)
      values[valueName] = elm ? elm.innerHTML : ''
    }
  }
  return values
}

/**
 * Writes the given values into a rendered item element. Only truthy values are
 * applied; each is delegated to the value-names utility (using `this.policy` for
 * safe content insertion).
 *
 * @param {Element} el - The item element to update.
 * @param {Object} values - A map of value name to value.
 * @param {Array} valueNames - The value-name definitions describing each slot.
 */
function set(el, values, valueNames) {
  for (let v in values) {
    if (values[v]) {
      valueNamesUtils.set(this.policy, el, v, values[v], valueNames)
    }
  }
}

/**
 * Renders a new item element from the given values using the template.
 *
 * @param {Object} values - The values to render into the item.
 * @param {Object} template - The template object returned by `getTemplate`.
 * @returns {Element} The rendered item element.
 */
function create(values, template) {
  return template.render(values)
}

/**
 * Removes an item element from its parent, if it is currently a child of it.
 *
 * @param {Element} el - The item element to remove.
 * @param {Element} parentEl - The expected parent container.
 */
function remove(el, parentEl) {
  if (el !== undefined && el.parentNode === parentEl) {
    parentEl.removeChild(el)
  }
}

/**
 * Appends an item element to the parent container, making it visible.
 *
 * @param {Element} el - The item element to show.
 * @param {Element} parentEl - The container to append to.
 */
function show(el, parentEl) {
  parentEl.appendChild(el)
}

/**
 * Removes all child nodes from the parent container.
 *
 * @param {Element} parentEl - The container to empty.
 */
function clear(parentEl) {
  /* .innerHTML = ''; fucks up IE */
  if (parentEl.hasChildNodes()) {
    while (parentEl.childNodes.length >= 1) {
      parentEl.removeChild(parentEl.firstChild)
    }
  }
}

export default templater