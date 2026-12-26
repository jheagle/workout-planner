"use strict";
var workoutPlanner = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __esm = (fn, res, err) => function __init() {
    if (err) throw err[0];
    try {
      return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
    } catch (e) {
      throw err = [e], e;
    }
  };
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // js-build-tools-inject:process
  var init_process = __esm({
    "js-build-tools-inject:process"() {
    }
  });

  // node_modules/core-js/internals/global-this.js
  var require_global_this = __commonJS({
    "node_modules/core-js/internals/global-this.js"(exports, module) {
      "use strict";
      init_process();
      var check = function(it) {
        return it && it.Math === Math && it;
      };
      module.exports = // eslint-disable-next-line es/no-global-this -- safe
      check(typeof globalThis == "object" && globalThis) || check(typeof window == "object" && window) || // eslint-disable-next-line no-restricted-globals -- safe
      check(typeof self == "object" && self) || check(typeof globalThis == "object" && globalThis) || check(typeof exports == "object" && exports) || // eslint-disable-next-line no-new-func -- fallback
      /* @__PURE__ */ (function() {
        return this;
      })() || Function("return this")();
    }
  });

  // node_modules/core-js/internals/fails.js
  var require_fails = __commonJS({
    "node_modules/core-js/internals/fails.js"(exports, module) {
      "use strict";
      init_process();
      module.exports = function(exec) {
        try {
          return !!exec();
        } catch (error) {
          return true;
        }
      };
    }
  });

  // node_modules/core-js/internals/descriptors.js
  var require_descriptors = __commonJS({
    "node_modules/core-js/internals/descriptors.js"(exports, module) {
      "use strict";
      init_process();
      var fails = require_fails();
      module.exports = !fails(function() {
        return Object.defineProperty({}, 1, { get: function() {
          return 7;
        } })[1] !== 7;
      });
    }
  });

  // node_modules/core-js/internals/function-bind-native.js
  var require_function_bind_native = __commonJS({
    "node_modules/core-js/internals/function-bind-native.js"(exports, module) {
      "use strict";
      init_process();
      var fails = require_fails();
      module.exports = !fails(function() {
        var test = function() {
        }.bind();
        return typeof test != "function" || test.hasOwnProperty("prototype");
      });
    }
  });

  // node_modules/core-js/internals/function-call.js
  var require_function_call = __commonJS({
    "node_modules/core-js/internals/function-call.js"(exports, module) {
      "use strict";
      init_process();
      var NATIVE_BIND = require_function_bind_native();
      var call = Function.prototype.call;
      module.exports = NATIVE_BIND ? call.bind(call) : function() {
        return call.apply(call, arguments);
      };
    }
  });

  // node_modules/core-js/internals/object-property-is-enumerable.js
  var require_object_property_is_enumerable = __commonJS({
    "node_modules/core-js/internals/object-property-is-enumerable.js"(exports) {
      "use strict";
      init_process();
      var $propertyIsEnumerable = {}.propertyIsEnumerable;
      var getOwnPropertyDescriptor = Object.getOwnPropertyDescriptor;
      var NASHORN_BUG = getOwnPropertyDescriptor && !$propertyIsEnumerable.call({ 1: 2 }, 1);
      exports.f = NASHORN_BUG ? function propertyIsEnumerable(V) {
        var descriptor = getOwnPropertyDescriptor(this, V);
        return !!descriptor && descriptor.enumerable;
      } : $propertyIsEnumerable;
    }
  });

  // node_modules/core-js/internals/create-property-descriptor.js
  var require_create_property_descriptor = __commonJS({
    "node_modules/core-js/internals/create-property-descriptor.js"(exports, module) {
      "use strict";
      init_process();
      module.exports = function(bitmap, value) {
        return {
          enumerable: !(bitmap & 1),
          configurable: !(bitmap & 2),
          writable: !(bitmap & 4),
          value
        };
      };
    }
  });

  // node_modules/core-js/internals/function-uncurry-this.js
  var require_function_uncurry_this = __commonJS({
    "node_modules/core-js/internals/function-uncurry-this.js"(exports, module) {
      "use strict";
      init_process();
      var NATIVE_BIND = require_function_bind_native();
      var FunctionPrototype = Function.prototype;
      var call = FunctionPrototype.call;
      var uncurryThisWithBind = NATIVE_BIND && FunctionPrototype.bind.bind(call, call);
      module.exports = NATIVE_BIND ? uncurryThisWithBind : function(fn) {
        return function() {
          return call.apply(fn, arguments);
        };
      };
    }
  });

  // node_modules/core-js/internals/classof-raw.js
  var require_classof_raw = __commonJS({
    "node_modules/core-js/internals/classof-raw.js"(exports, module) {
      "use strict";
      init_process();
      var uncurryThis = require_function_uncurry_this();
      var toString = uncurryThis({}.toString);
      var stringSlice = uncurryThis("".slice);
      module.exports = function(it) {
        return stringSlice(toString(it), 8, -1);
      };
    }
  });

  // node_modules/core-js/internals/indexed-object.js
  var require_indexed_object = __commonJS({
    "node_modules/core-js/internals/indexed-object.js"(exports, module) {
      "use strict";
      init_process();
      var uncurryThis = require_function_uncurry_this();
      var fails = require_fails();
      var classof = require_classof_raw();
      var $Object = Object;
      var split = uncurryThis("".split);
      module.exports = fails(function() {
        return !$Object("z").propertyIsEnumerable(0);
      }) ? function(it) {
        return classof(it) === "String" ? split(it, "") : $Object(it);
      } : $Object;
    }
  });

  // node_modules/core-js/internals/is-null-or-undefined.js
  var require_is_null_or_undefined = __commonJS({
    "node_modules/core-js/internals/is-null-or-undefined.js"(exports, module) {
      "use strict";
      init_process();
      module.exports = function(it) {
        return it === null || it === void 0;
      };
    }
  });

  // node_modules/core-js/internals/require-object-coercible.js
  var require_require_object_coercible = __commonJS({
    "node_modules/core-js/internals/require-object-coercible.js"(exports, module) {
      "use strict";
      init_process();
      var isNullOrUndefined = require_is_null_or_undefined();
      var $TypeError = TypeError;
      module.exports = function(it) {
        if (isNullOrUndefined(it)) throw new $TypeError("Can't call method on " + it);
        return it;
      };
    }
  });

  // node_modules/core-js/internals/to-indexed-object.js
  var require_to_indexed_object = __commonJS({
    "node_modules/core-js/internals/to-indexed-object.js"(exports, module) {
      "use strict";
      init_process();
      var IndexedObject = require_indexed_object();
      var requireObjectCoercible = require_require_object_coercible();
      module.exports = function(it) {
        return IndexedObject(requireObjectCoercible(it));
      };
    }
  });

  // node_modules/core-js/internals/is-callable.js
  var require_is_callable = __commonJS({
    "node_modules/core-js/internals/is-callable.js"(exports, module) {
      "use strict";
      init_process();
      var documentAll = typeof document == "object" && document.all;
      module.exports = typeof documentAll == "undefined" && documentAll !== void 0 ? function(argument) {
        return typeof argument == "function" || argument === documentAll;
      } : function(argument) {
        return typeof argument == "function";
      };
    }
  });

  // node_modules/core-js/internals/is-object.js
  var require_is_object = __commonJS({
    "node_modules/core-js/internals/is-object.js"(exports, module) {
      "use strict";
      init_process();
      var isCallable = require_is_callable();
      module.exports = function(it) {
        return typeof it == "object" ? it !== null : isCallable(it);
      };
    }
  });

  // node_modules/core-js/internals/get-built-in.js
  var require_get_built_in = __commonJS({
    "node_modules/core-js/internals/get-built-in.js"(exports, module) {
      "use strict";
      init_process();
      var globalThis2 = require_global_this();
      var isCallable = require_is_callable();
      var aFunction = function(argument) {
        return isCallable(argument) ? argument : void 0;
      };
      module.exports = function(namespace, method) {
        return arguments.length < 2 ? aFunction(globalThis2[namespace]) : globalThis2[namespace] && globalThis2[namespace][method];
      };
    }
  });

  // node_modules/core-js/internals/object-is-prototype-of.js
  var require_object_is_prototype_of = __commonJS({
    "node_modules/core-js/internals/object-is-prototype-of.js"(exports, module) {
      "use strict";
      init_process();
      var uncurryThis = require_function_uncurry_this();
      module.exports = uncurryThis({}.isPrototypeOf);
    }
  });

  // node_modules/core-js/internals/environment-user-agent.js
  var require_environment_user_agent = __commonJS({
    "node_modules/core-js/internals/environment-user-agent.js"(exports, module) {
      "use strict";
      init_process();
      var globalThis2 = require_global_this();
      var navigator2 = globalThis2.navigator;
      var userAgent = navigator2 && navigator2.userAgent;
      module.exports = userAgent ? String(userAgent) : "";
    }
  });

  // node_modules/core-js/internals/environment-v8-version.js
  var require_environment_v8_version = __commonJS({
    "node_modules/core-js/internals/environment-v8-version.js"(exports, module) {
      "use strict";
      init_process();
      var globalThis2 = require_global_this();
      var userAgent = require_environment_user_agent();
      var process = globalThis2.process;
      var Deno = globalThis2.Deno;
      var versions = process && process.versions || Deno && Deno.version;
      var v8 = versions && versions.v8;
      var match;
      var version;
      if (v8) {
        match = v8.split(".");
        version = match[0] > 0 && match[0] < 4 ? 1 : +(match[0] + match[1]);
      }
      if (!version && userAgent) {
        match = userAgent.match(/Edge\/(\d+)/);
        if (!match || match[1] >= 74) {
          match = userAgent.match(/Chrome\/(\d+)/);
          if (match) version = +match[1];
        }
      }
      module.exports = version;
    }
  });

  // node_modules/core-js/internals/symbol-constructor-detection.js
  var require_symbol_constructor_detection = __commonJS({
    "node_modules/core-js/internals/symbol-constructor-detection.js"(exports, module) {
      "use strict";
      init_process();
      var V8_VERSION = require_environment_v8_version();
      var fails = require_fails();
      var globalThis2 = require_global_this();
      var $String = globalThis2.String;
      module.exports = !!Object.getOwnPropertySymbols && !fails(function() {
        var symbol = /* @__PURE__ */ Symbol("symbol detection");
        return !$String(symbol) || !(Object(symbol) instanceof Symbol) || // Chrome 38-40 symbols are not inherited from DOM collections prototypes to instances
        !Symbol.sham && V8_VERSION && V8_VERSION < 41;
      });
    }
  });

  // node_modules/core-js/internals/use-symbol-as-uid.js
  var require_use_symbol_as_uid = __commonJS({
    "node_modules/core-js/internals/use-symbol-as-uid.js"(exports, module) {
      "use strict";
      init_process();
      var NATIVE_SYMBOL = require_symbol_constructor_detection();
      module.exports = NATIVE_SYMBOL && !Symbol.sham && typeof Symbol.iterator == "symbol";
    }
  });

  // node_modules/core-js/internals/is-symbol.js
  var require_is_symbol = __commonJS({
    "node_modules/core-js/internals/is-symbol.js"(exports, module) {
      "use strict";
      init_process();
      var getBuiltIn = require_get_built_in();
      var isCallable = require_is_callable();
      var isPrototypeOf = require_object_is_prototype_of();
      var USE_SYMBOL_AS_UID = require_use_symbol_as_uid();
      var $Object = Object;
      module.exports = USE_SYMBOL_AS_UID ? function(it) {
        return typeof it == "symbol";
      } : function(it) {
        var $Symbol = getBuiltIn("Symbol");
        return isCallable($Symbol) && isPrototypeOf($Symbol.prototype, $Object(it));
      };
    }
  });

  // node_modules/core-js/internals/try-to-string.js
  var require_try_to_string = __commonJS({
    "node_modules/core-js/internals/try-to-string.js"(exports, module) {
      "use strict";
      init_process();
      var $String = String;
      module.exports = function(argument) {
        try {
          return $String(argument);
        } catch (error) {
          return "Object";
        }
      };
    }
  });

  // node_modules/core-js/internals/a-callable.js
  var require_a_callable = __commonJS({
    "node_modules/core-js/internals/a-callable.js"(exports, module) {
      "use strict";
      init_process();
      var isCallable = require_is_callable();
      var tryToString = require_try_to_string();
      var $TypeError = TypeError;
      module.exports = function(argument) {
        if (isCallable(argument)) return argument;
        throw new $TypeError(tryToString(argument) + " is not a function");
      };
    }
  });

  // node_modules/core-js/internals/get-method.js
  var require_get_method = __commonJS({
    "node_modules/core-js/internals/get-method.js"(exports, module) {
      "use strict";
      init_process();
      var aCallable = require_a_callable();
      var isNullOrUndefined = require_is_null_or_undefined();
      module.exports = function(V, P) {
        var func = V[P];
        return isNullOrUndefined(func) ? void 0 : aCallable(func);
      };
    }
  });

  // node_modules/core-js/internals/ordinary-to-primitive.js
  var require_ordinary_to_primitive = __commonJS({
    "node_modules/core-js/internals/ordinary-to-primitive.js"(exports, module) {
      "use strict";
      init_process();
      var call = require_function_call();
      var isCallable = require_is_callable();
      var isObject = require_is_object();
      var $TypeError = TypeError;
      module.exports = function(input, pref) {
        var fn, val;
        if (pref === "string" && isCallable(fn = input.toString) && !isObject(val = call(fn, input))) return val;
        if (isCallable(fn = input.valueOf) && !isObject(val = call(fn, input))) return val;
        if (pref !== "string" && isCallable(fn = input.toString) && !isObject(val = call(fn, input))) return val;
        throw new $TypeError("Can't convert object to primitive value");
      };
    }
  });

  // node_modules/core-js/internals/is-pure.js
  var require_is_pure = __commonJS({
    "node_modules/core-js/internals/is-pure.js"(exports, module) {
      "use strict";
      init_process();
      module.exports = false;
    }
  });

  // node_modules/core-js/internals/define-global-property.js
  var require_define_global_property = __commonJS({
    "node_modules/core-js/internals/define-global-property.js"(exports, module) {
      "use strict";
      init_process();
      var globalThis2 = require_global_this();
      var defineProperty = Object.defineProperty;
      module.exports = function(key, value) {
        try {
          defineProperty(globalThis2, key, { value, configurable: true, writable: true });
        } catch (error) {
          globalThis2[key] = value;
        }
        return value;
      };
    }
  });

  // node_modules/core-js/internals/shared-store.js
  var require_shared_store = __commonJS({
    "node_modules/core-js/internals/shared-store.js"(exports, module) {
      "use strict";
      init_process();
      var IS_PURE = require_is_pure();
      var globalThis2 = require_global_this();
      var defineGlobalProperty = require_define_global_property();
      var SHARED = "__core-js_shared__";
      var store = module.exports = globalThis2[SHARED] || defineGlobalProperty(SHARED, {});
      (store.versions || (store.versions = [])).push({
        version: "3.51.0",
        mode: IS_PURE ? "pure" : "global",
        copyright: "\xA9 2013\u20132025 Denis Pushkarev (zloirock.ru), 2025\u20132026 CoreJS Company (core-js.io). All rights reserved.",
        license: "https://github.com/zloirock/core-js/blob/v3.51.0/LICENSE",
        source: "https://github.com/zloirock/core-js"
      });
    }
  });

  // node_modules/core-js/internals/shared.js
  var require_shared = __commonJS({
    "node_modules/core-js/internals/shared.js"(exports, module) {
      "use strict";
      init_process();
      var store = require_shared_store();
      var create = Object.create || Object;
      module.exports = function(key, value) {
        return store[key] || (store[key] = value || create(null));
      };
    }
  });

  // node_modules/core-js/internals/to-object.js
  var require_to_object = __commonJS({
    "node_modules/core-js/internals/to-object.js"(exports, module) {
      "use strict";
      init_process();
      var requireObjectCoercible = require_require_object_coercible();
      var $Object = Object;
      module.exports = function(argument) {
        return $Object(requireObjectCoercible(argument));
      };
    }
  });

  // node_modules/core-js/internals/has-own-property.js
  var require_has_own_property = __commonJS({
    "node_modules/core-js/internals/has-own-property.js"(exports, module) {
      "use strict";
      init_process();
      var uncurryThis = require_function_uncurry_this();
      var toObject = require_to_object();
      var hasOwnProperty = uncurryThis({}.hasOwnProperty);
      module.exports = Object.hasOwn || function hasOwn(it, key) {
        return hasOwnProperty(toObject(it), key);
      };
    }
  });

  // node_modules/core-js/internals/uid.js
  var require_uid = __commonJS({
    "node_modules/core-js/internals/uid.js"(exports, module) {
      "use strict";
      init_process();
      var uncurryThis = require_function_uncurry_this();
      var id = 0;
      var postfix = Math.random();
      var toString = uncurryThis(1.1.toString);
      module.exports = function(key) {
        return "Symbol(" + (key === void 0 ? "" : key) + ")_" + toString(++id + postfix, 36);
      };
    }
  });

  // node_modules/core-js/internals/well-known-symbol.js
  var require_well_known_symbol = __commonJS({
    "node_modules/core-js/internals/well-known-symbol.js"(exports, module) {
      "use strict";
      init_process();
      var globalThis2 = require_global_this();
      var shared = require_shared();
      var hasOwn = require_has_own_property();
      var uid = require_uid();
      var NATIVE_SYMBOL = require_symbol_constructor_detection();
      var USE_SYMBOL_AS_UID = require_use_symbol_as_uid();
      var Symbol2 = globalThis2.Symbol;
      var WellKnownSymbolsStore = shared("wks");
      var createWellKnownSymbol = USE_SYMBOL_AS_UID ? Symbol2["for"] || Symbol2 : Symbol2 && Symbol2.withoutSetter || uid;
      module.exports = function(name) {
        if (!hasOwn(WellKnownSymbolsStore, name)) {
          WellKnownSymbolsStore[name] = NATIVE_SYMBOL && hasOwn(Symbol2, name) ? Symbol2[name] : createWellKnownSymbol("Symbol." + name);
        }
        return WellKnownSymbolsStore[name];
      };
    }
  });

  // node_modules/core-js/internals/to-primitive.js
  var require_to_primitive = __commonJS({
    "node_modules/core-js/internals/to-primitive.js"(exports, module) {
      "use strict";
      init_process();
      var call = require_function_call();
      var isObject = require_is_object();
      var isSymbol = require_is_symbol();
      var getMethod = require_get_method();
      var ordinaryToPrimitive = require_ordinary_to_primitive();
      var wellKnownSymbol = require_well_known_symbol();
      var $TypeError = TypeError;
      var TO_PRIMITIVE = wellKnownSymbol("toPrimitive");
      module.exports = function(input, pref) {
        if (!isObject(input) || isSymbol(input)) return input;
        var exoticToPrim = getMethod(input, TO_PRIMITIVE);
        var result;
        if (exoticToPrim) {
          if (pref === void 0) pref = "default";
          result = call(exoticToPrim, input, pref);
          if (!isObject(result) || isSymbol(result)) return result;
          throw new $TypeError("Can't convert object to primitive value");
        }
        if (pref === void 0) pref = "number";
        return ordinaryToPrimitive(input, pref);
      };
    }
  });

  // node_modules/core-js/internals/to-property-key.js
  var require_to_property_key = __commonJS({
    "node_modules/core-js/internals/to-property-key.js"(exports, module) {
      "use strict";
      init_process();
      var toPrimitive = require_to_primitive();
      var isSymbol = require_is_symbol();
      module.exports = function(argument) {
        var key = toPrimitive(argument, "string");
        return isSymbol(key) ? key : key + "";
      };
    }
  });

  // node_modules/core-js/internals/document-create-element.js
  var require_document_create_element = __commonJS({
    "node_modules/core-js/internals/document-create-element.js"(exports, module) {
      "use strict";
      init_process();
      var globalThis2 = require_global_this();
      var isObject = require_is_object();
      var document2 = globalThis2.document;
      var EXISTS = isObject(document2) && isObject(document2.createElement);
      module.exports = function(it) {
        return EXISTS ? document2.createElement(it) : {};
      };
    }
  });

  // node_modules/core-js/internals/ie8-dom-define.js
  var require_ie8_dom_define = __commonJS({
    "node_modules/core-js/internals/ie8-dom-define.js"(exports, module) {
      "use strict";
      init_process();
      var DESCRIPTORS = require_descriptors();
      var fails = require_fails();
      var createElement = require_document_create_element();
      module.exports = !DESCRIPTORS && !fails(function() {
        return Object.defineProperty(createElement("div"), "a", {
          get: function() {
            return 7;
          }
        }).a !== 7;
      });
    }
  });

  // node_modules/core-js/internals/object-get-own-property-descriptor.js
  var require_object_get_own_property_descriptor = __commonJS({
    "node_modules/core-js/internals/object-get-own-property-descriptor.js"(exports) {
      "use strict";
      init_process();
      var DESCRIPTORS = require_descriptors();
      var call = require_function_call();
      var propertyIsEnumerableModule = require_object_property_is_enumerable();
      var createPropertyDescriptor = require_create_property_descriptor();
      var toIndexedObject = require_to_indexed_object();
      var toPropertyKey = require_to_property_key();
      var hasOwn = require_has_own_property();
      var IE8_DOM_DEFINE = require_ie8_dom_define();
      var $getOwnPropertyDescriptor = Object.getOwnPropertyDescriptor;
      exports.f = DESCRIPTORS ? $getOwnPropertyDescriptor : function getOwnPropertyDescriptor(O, P) {
        O = toIndexedObject(O);
        P = toPropertyKey(P);
        if (IE8_DOM_DEFINE) try {
          return $getOwnPropertyDescriptor(O, P);
        } catch (error) {
        }
        if (hasOwn(O, P)) return createPropertyDescriptor(!call(propertyIsEnumerableModule.f, O, P), O[P]);
      };
    }
  });

  // node_modules/core-js/internals/v8-prototype-define-bug.js
  var require_v8_prototype_define_bug = __commonJS({
    "node_modules/core-js/internals/v8-prototype-define-bug.js"(exports, module) {
      "use strict";
      init_process();
      var DESCRIPTORS = require_descriptors();
      var fails = require_fails();
      module.exports = DESCRIPTORS && fails(function() {
        return Object.defineProperty(function() {
        }, "prototype", {
          value: 42,
          writable: false
        }).prototype !== 42;
      });
    }
  });

  // node_modules/core-js/internals/an-object.js
  var require_an_object = __commonJS({
    "node_modules/core-js/internals/an-object.js"(exports, module) {
      "use strict";
      init_process();
      var isObject = require_is_object();
      var $String = String;
      var $TypeError = TypeError;
      module.exports = function(argument) {
        if (isObject(argument)) return argument;
        throw new $TypeError($String(argument) + " is not an object");
      };
    }
  });

  // node_modules/core-js/internals/object-define-property.js
  var require_object_define_property = __commonJS({
    "node_modules/core-js/internals/object-define-property.js"(exports) {
      "use strict";
      init_process();
      var DESCRIPTORS = require_descriptors();
      var IE8_DOM_DEFINE = require_ie8_dom_define();
      var V8_PROTOTYPE_DEFINE_BUG = require_v8_prototype_define_bug();
      var anObject = require_an_object();
      var toPropertyKey = require_to_property_key();
      var $TypeError = TypeError;
      var $defineProperty = Object.defineProperty;
      var $getOwnPropertyDescriptor = Object.getOwnPropertyDescriptor;
      var ENUMERABLE = "enumerable";
      var CONFIGURABLE = "configurable";
      var WRITABLE = "writable";
      exports.f = DESCRIPTORS ? V8_PROTOTYPE_DEFINE_BUG ? function defineProperty(O, P, Attributes) {
        anObject(O);
        P = toPropertyKey(P);
        anObject(Attributes);
        if (typeof O === "function" && P === "prototype" && "value" in Attributes && WRITABLE in Attributes && !Attributes[WRITABLE]) {
          var current = $getOwnPropertyDescriptor(O, P);
          if (current && current[WRITABLE]) {
            O[P] = Attributes.value;
            Attributes = {
              configurable: CONFIGURABLE in Attributes ? Attributes[CONFIGURABLE] : current[CONFIGURABLE],
              enumerable: ENUMERABLE in Attributes ? Attributes[ENUMERABLE] : current[ENUMERABLE],
              writable: false
            };
          }
        }
        return $defineProperty(O, P, Attributes);
      } : $defineProperty : function defineProperty(O, P, Attributes) {
        anObject(O);
        P = toPropertyKey(P);
        anObject(Attributes);
        if (IE8_DOM_DEFINE) try {
          return $defineProperty(O, P, Attributes);
        } catch (error) {
        }
        if ("get" in Attributes || "set" in Attributes) throw new $TypeError("Accessors not supported");
        if ("value" in Attributes) O[P] = Attributes.value;
        return O;
      };
    }
  });

  // node_modules/core-js/internals/create-non-enumerable-property.js
  var require_create_non_enumerable_property = __commonJS({
    "node_modules/core-js/internals/create-non-enumerable-property.js"(exports, module) {
      "use strict";
      init_process();
      var DESCRIPTORS = require_descriptors();
      var definePropertyModule = require_object_define_property();
      var createPropertyDescriptor = require_create_property_descriptor();
      module.exports = DESCRIPTORS ? function(object, key, value) {
        return definePropertyModule.f(object, key, createPropertyDescriptor(1, value));
      } : function(object, key, value) {
        object[key] = value;
        return object;
      };
    }
  });

  // node_modules/core-js/internals/function-name.js
  var require_function_name = __commonJS({
    "node_modules/core-js/internals/function-name.js"(exports, module) {
      "use strict";
      init_process();
      var DESCRIPTORS = require_descriptors();
      var hasOwn = require_has_own_property();
      var FunctionPrototype = Function.prototype;
      var getDescriptor = DESCRIPTORS && Object.getOwnPropertyDescriptor;
      var EXISTS = hasOwn(FunctionPrototype, "name");
      var PROPER = EXISTS && function something() {
      }.name === "something";
      var CONFIGURABLE = EXISTS && (!DESCRIPTORS || DESCRIPTORS && getDescriptor(FunctionPrototype, "name").configurable);
      module.exports = {
        EXISTS,
        PROPER,
        CONFIGURABLE
      };
    }
  });

  // node_modules/core-js/internals/inspect-source.js
  var require_inspect_source = __commonJS({
    "node_modules/core-js/internals/inspect-source.js"(exports, module) {
      "use strict";
      init_process();
      var uncurryThis = require_function_uncurry_this();
      var isCallable = require_is_callable();
      var store = require_shared_store();
      var functionToString = uncurryThis(Function.toString);
      if (!isCallable(store.inspectSource)) {
        store.inspectSource = function(it) {
          return functionToString(it);
        };
      }
      module.exports = store.inspectSource;
    }
  });

  // node_modules/core-js/internals/weak-map-basic-detection.js
  var require_weak_map_basic_detection = __commonJS({
    "node_modules/core-js/internals/weak-map-basic-detection.js"(exports, module) {
      "use strict";
      init_process();
      var globalThis2 = require_global_this();
      var isCallable = require_is_callable();
      var WeakMap = globalThis2.WeakMap;
      module.exports = isCallable(WeakMap) && /native code/.test(String(WeakMap));
    }
  });

  // node_modules/core-js/internals/shared-key.js
  var require_shared_key = __commonJS({
    "node_modules/core-js/internals/shared-key.js"(exports, module) {
      "use strict";
      init_process();
      var shared = require_shared();
      var uid = require_uid();
      var keys = shared("keys");
      module.exports = function(key) {
        return keys[key] || (keys[key] = uid(key));
      };
    }
  });

  // node_modules/core-js/internals/hidden-keys.js
  var require_hidden_keys = __commonJS({
    "node_modules/core-js/internals/hidden-keys.js"(exports, module) {
      "use strict";
      init_process();
      module.exports = {};
    }
  });

  // node_modules/core-js/internals/internal-state.js
  var require_internal_state = __commonJS({
    "node_modules/core-js/internals/internal-state.js"(exports, module) {
      "use strict";
      init_process();
      var NATIVE_WEAK_MAP = require_weak_map_basic_detection();
      var globalThis2 = require_global_this();
      var isObject = require_is_object();
      var createNonEnumerableProperty = require_create_non_enumerable_property();
      var hasOwn = require_has_own_property();
      var shared = require_shared_store();
      var sharedKey = require_shared_key();
      var hiddenKeys = require_hidden_keys();
      var OBJECT_ALREADY_INITIALIZED = "Object already initialized";
      var TypeError2 = globalThis2.TypeError;
      var WeakMap = globalThis2.WeakMap;
      var set;
      var get;
      var has;
      var enforce = function(it) {
        return has(it) ? get(it) : set(it, {});
      };
      var getterFor = function(TYPE) {
        return function(it) {
          var state;
          if (!isObject(it) || (state = get(it)).type !== TYPE) {
            throw new TypeError2("Incompatible receiver, " + TYPE + " required");
          }
          return state;
        };
      };
      if (NATIVE_WEAK_MAP || shared.state) {
        store = shared.state || (shared.state = new WeakMap());
        store.get = store.get;
        store.has = store.has;
        store.set = store.set;
        set = function(it, metadata) {
          if (store.has(it)) throw new TypeError2(OBJECT_ALREADY_INITIALIZED);
          metadata.facade = it;
          store.set(it, metadata);
          return metadata;
        };
        get = function(it) {
          return store.get(it) || {};
        };
        has = function(it) {
          return store.has(it);
        };
      } else {
        STATE = sharedKey("state");
        hiddenKeys[STATE] = true;
        set = function(it, metadata) {
          if (hasOwn(it, STATE)) throw new TypeError2(OBJECT_ALREADY_INITIALIZED);
          metadata.facade = it;
          createNonEnumerableProperty(it, STATE, metadata);
          return metadata;
        };
        get = function(it) {
          return hasOwn(it, STATE) ? it[STATE] : {};
        };
        has = function(it) {
          return hasOwn(it, STATE);
        };
      }
      var store;
      var STATE;
      module.exports = {
        set,
        get,
        has,
        enforce,
        getterFor
      };
    }
  });

  // node_modules/core-js/internals/make-built-in.js
  var require_make_built_in = __commonJS({
    "node_modules/core-js/internals/make-built-in.js"(exports, module) {
      "use strict";
      init_process();
      var uncurryThis = require_function_uncurry_this();
      var fails = require_fails();
      var isCallable = require_is_callable();
      var hasOwn = require_has_own_property();
      var DESCRIPTORS = require_descriptors();
      var CONFIGURABLE_FUNCTION_NAME = require_function_name().CONFIGURABLE;
      var inspectSource = require_inspect_source();
      var InternalStateModule = require_internal_state();
      var enforceInternalState = InternalStateModule.enforce;
      var getInternalState = InternalStateModule.get;
      var $String = String;
      var defineProperty = Object.defineProperty;
      var stringSlice = uncurryThis("".slice);
      var replace = uncurryThis("".replace);
      var join = uncurryThis([].join);
      var CONFIGURABLE_LENGTH = DESCRIPTORS && !fails(function() {
        return defineProperty(function() {
        }, "length", { value: 8 }).length !== 8;
      });
      var TEMPLATE = String(String).split("String");
      var makeBuiltIn = module.exports = function(value, name, options) {
        if (stringSlice($String(name), 0, 7) === "Symbol(") {
          name = "[" + replace($String(name), /^Symbol\(([^)]*)\).*$/, "$1") + "]";
        }
        if (options && options.getter) name = "get " + name;
        if (options && options.setter) name = "set " + name;
        if (!hasOwn(value, "name") || CONFIGURABLE_FUNCTION_NAME && value.name !== name) {
          if (DESCRIPTORS) defineProperty(value, "name", { value: name, configurable: true });
          else value.name = name;
        }
        if (CONFIGURABLE_LENGTH && options && hasOwn(options, "arity") && value.length !== options.arity) {
          defineProperty(value, "length", { value: options.arity });
        }
        try {
          if (options && hasOwn(options, "constructor") && options.constructor) {
            if (DESCRIPTORS) defineProperty(value, "prototype", { writable: false });
          } else if (value.prototype) value.prototype = void 0;
        } catch (error) {
        }
        var state = enforceInternalState(value);
        if (!hasOwn(state, "source")) {
          state.source = join(TEMPLATE, typeof name == "string" ? name : "");
        }
        return value;
      };
      Function.prototype.toString = makeBuiltIn(function toString() {
        return isCallable(this) && getInternalState(this).source || inspectSource(this);
      }, "toString");
    }
  });

  // node_modules/core-js/internals/define-built-in.js
  var require_define_built_in = __commonJS({
    "node_modules/core-js/internals/define-built-in.js"(exports, module) {
      "use strict";
      init_process();
      var isCallable = require_is_callable();
      var definePropertyModule = require_object_define_property();
      var makeBuiltIn = require_make_built_in();
      var defineGlobalProperty = require_define_global_property();
      module.exports = function(O, key, value, options) {
        if (!options) options = {};
        var simple = options.enumerable;
        var name = options.name !== void 0 ? options.name : key;
        if (isCallable(value)) makeBuiltIn(value, name, options);
        if (options.global) {
          if (simple) O[key] = value;
          else defineGlobalProperty(key, value);
        } else {
          try {
            if (!options.unsafe) delete O[key];
            else if (O[key]) simple = true;
          } catch (error) {
          }
          if (simple) O[key] = value;
          else definePropertyModule.f(O, key, {
            value,
            enumerable: false,
            configurable: !options.nonConfigurable,
            writable: !options.nonWritable
          });
        }
        return O;
      };
    }
  });

  // node_modules/core-js/internals/math-trunc.js
  var require_math_trunc = __commonJS({
    "node_modules/core-js/internals/math-trunc.js"(exports, module) {
      "use strict";
      init_process();
      var ceil = Math.ceil;
      var floor = Math.floor;
      module.exports = Math.trunc || function trunc(x) {
        var n = +x;
        return (n > 0 ? floor : ceil)(n);
      };
    }
  });

  // node_modules/core-js/internals/to-integer-or-infinity.js
  var require_to_integer_or_infinity = __commonJS({
    "node_modules/core-js/internals/to-integer-or-infinity.js"(exports, module) {
      "use strict";
      init_process();
      var trunc = require_math_trunc();
      module.exports = function(argument) {
        var number = +argument;
        return number !== number || number === 0 ? 0 : trunc(number);
      };
    }
  });

  // node_modules/core-js/internals/to-absolute-index.js
  var require_to_absolute_index = __commonJS({
    "node_modules/core-js/internals/to-absolute-index.js"(exports, module) {
      "use strict";
      init_process();
      var toIntegerOrInfinity = require_to_integer_or_infinity();
      var max = Math.max;
      var min = Math.min;
      module.exports = function(index, length) {
        var integer = toIntegerOrInfinity(index);
        return integer < 0 ? max(integer + length, 0) : min(integer, length);
      };
    }
  });

  // node_modules/core-js/internals/to-length.js
  var require_to_length = __commonJS({
    "node_modules/core-js/internals/to-length.js"(exports, module) {
      "use strict";
      init_process();
      var toIntegerOrInfinity = require_to_integer_or_infinity();
      var min = Math.min;
      module.exports = function(argument) {
        var len = toIntegerOrInfinity(argument);
        return len > 0 ? min(len, 9007199254740991) : 0;
      };
    }
  });

  // node_modules/core-js/internals/length-of-array-like.js
  var require_length_of_array_like = __commonJS({
    "node_modules/core-js/internals/length-of-array-like.js"(exports, module) {
      "use strict";
      init_process();
      var toLength = require_to_length();
      module.exports = function(obj) {
        return toLength(obj.length);
      };
    }
  });

  // node_modules/core-js/internals/array-includes.js
  var require_array_includes = __commonJS({
    "node_modules/core-js/internals/array-includes.js"(exports, module) {
      "use strict";
      init_process();
      var toIndexedObject = require_to_indexed_object();
      var toAbsoluteIndex = require_to_absolute_index();
      var lengthOfArrayLike = require_length_of_array_like();
      var createMethod = function(IS_INCLUDES) {
        return function($this, el, fromIndex) {
          var O = toIndexedObject($this);
          var length = lengthOfArrayLike(O);
          if (length === 0) return !IS_INCLUDES && -1;
          var index = toAbsoluteIndex(fromIndex, length);
          var value;
          if (IS_INCLUDES && el !== el) while (length > index) {
            value = O[index++];
            if (value !== value) return true;
          }
          else for (; length > index; index++) {
            if ((IS_INCLUDES || index in O) && O[index] === el) return IS_INCLUDES || index || 0;
          }
          return !IS_INCLUDES && -1;
        };
      };
      module.exports = {
        // `Array.prototype.includes` method
        // https://tc39.es/ecma262/#sec-array.prototype.includes
        includes: createMethod(true),
        // `Array.prototype.indexOf` method
        // https://tc39.es/ecma262/#sec-array.prototype.indexof
        indexOf: createMethod(false)
      };
    }
  });

  // node_modules/core-js/internals/object-keys-internal.js
  var require_object_keys_internal = __commonJS({
    "node_modules/core-js/internals/object-keys-internal.js"(exports, module) {
      "use strict";
      init_process();
      var uncurryThis = require_function_uncurry_this();
      var hasOwn = require_has_own_property();
      var toIndexedObject = require_to_indexed_object();
      var indexOf = require_array_includes().indexOf;
      var hiddenKeys = require_hidden_keys();
      var push = uncurryThis([].push);
      module.exports = function(object, names) {
        var O = toIndexedObject(object);
        var i = 0;
        var result = [];
        var key;
        for (key in O) !hasOwn(hiddenKeys, key) && hasOwn(O, key) && push(result, key);
        while (names.length > i) if (hasOwn(O, key = names[i++])) {
          ~indexOf(result, key) || push(result, key);
        }
        return result;
      };
    }
  });

  // node_modules/core-js/internals/enum-bug-keys.js
  var require_enum_bug_keys = __commonJS({
    "node_modules/core-js/internals/enum-bug-keys.js"(exports, module) {
      "use strict";
      init_process();
      module.exports = [
        "constructor",
        "hasOwnProperty",
        "isPrototypeOf",
        "propertyIsEnumerable",
        "toLocaleString",
        "toString",
        "valueOf"
      ];
    }
  });

  // node_modules/core-js/internals/object-get-own-property-names.js
  var require_object_get_own_property_names = __commonJS({
    "node_modules/core-js/internals/object-get-own-property-names.js"(exports) {
      "use strict";
      init_process();
      var internalObjectKeys = require_object_keys_internal();
      var enumBugKeys = require_enum_bug_keys();
      var hiddenKeys = enumBugKeys.concat("length", "prototype");
      exports.f = Object.getOwnPropertyNames || function getOwnPropertyNames(O) {
        return internalObjectKeys(O, hiddenKeys);
      };
    }
  });

  // node_modules/core-js/internals/object-get-own-property-symbols.js
  var require_object_get_own_property_symbols = __commonJS({
    "node_modules/core-js/internals/object-get-own-property-symbols.js"(exports) {
      "use strict";
      init_process();
      exports.f = Object.getOwnPropertySymbols;
    }
  });

  // node_modules/core-js/internals/own-keys.js
  var require_own_keys = __commonJS({
    "node_modules/core-js/internals/own-keys.js"(exports, module) {
      "use strict";
      init_process();
      var getBuiltIn = require_get_built_in();
      var uncurryThis = require_function_uncurry_this();
      var getOwnPropertyNamesModule = require_object_get_own_property_names();
      var getOwnPropertySymbolsModule = require_object_get_own_property_symbols();
      var anObject = require_an_object();
      var concat = uncurryThis([].concat);
      module.exports = getBuiltIn("Reflect", "ownKeys") || function ownKeys(it) {
        var keys = getOwnPropertyNamesModule.f(anObject(it));
        var getOwnPropertySymbols = getOwnPropertySymbolsModule.f;
        return getOwnPropertySymbols ? concat(keys, getOwnPropertySymbols(it)) : keys;
      };
    }
  });

  // node_modules/core-js/internals/copy-constructor-properties.js
  var require_copy_constructor_properties = __commonJS({
    "node_modules/core-js/internals/copy-constructor-properties.js"(exports, module) {
      "use strict";
      init_process();
      var hasOwn = require_has_own_property();
      var ownKeys = require_own_keys();
      var getOwnPropertyDescriptorModule = require_object_get_own_property_descriptor();
      var definePropertyModule = require_object_define_property();
      module.exports = function(target, source, exceptions) {
        var keys = ownKeys(source);
        var defineProperty = definePropertyModule.f;
        var getOwnPropertyDescriptor = getOwnPropertyDescriptorModule.f;
        for (var i = 0; i < keys.length; i++) {
          var key = keys[i];
          if (!hasOwn(target, key) && !(exceptions && hasOwn(exceptions, key))) {
            defineProperty(target, key, getOwnPropertyDescriptor(source, key));
          }
        }
      };
    }
  });

  // node_modules/core-js/internals/is-forced.js
  var require_is_forced = __commonJS({
    "node_modules/core-js/internals/is-forced.js"(exports, module) {
      "use strict";
      init_process();
      var fails = require_fails();
      var isCallable = require_is_callable();
      var replacement = /#|\.prototype\./;
      var isForced = function(feature, detection) {
        var value = data[normalize(feature)];
        return value === POLYFILL ? true : value === NATIVE ? false : isCallable(detection) ? fails(detection) : !!detection;
      };
      var normalize = isForced.normalize = function(string) {
        return String(string).replace(replacement, ".").toLowerCase();
      };
      var data = isForced.data = {};
      var NATIVE = isForced.NATIVE = "N";
      var POLYFILL = isForced.POLYFILL = "P";
      module.exports = isForced;
    }
  });

  // node_modules/core-js/internals/export.js
  var require_export = __commonJS({
    "node_modules/core-js/internals/export.js"(exports, module) {
      "use strict";
      init_process();
      var globalThis2 = require_global_this();
      var getOwnPropertyDescriptor = require_object_get_own_property_descriptor().f;
      var createNonEnumerableProperty = require_create_non_enumerable_property();
      var defineBuiltIn = require_define_built_in();
      var defineGlobalProperty = require_define_global_property();
      var copyConstructorProperties = require_copy_constructor_properties();
      var isForced = require_is_forced();
      module.exports = function(options, source) {
        var TARGET = options.target;
        var GLOBAL = options.global;
        var STATIC = options.stat;
        var FORCED, target, key, targetProperty, sourceProperty, descriptor;
        if (GLOBAL) {
          target = globalThis2;
        } else if (STATIC) {
          target = globalThis2[TARGET] || defineGlobalProperty(TARGET, {});
        } else {
          target = globalThis2[TARGET] && globalThis2[TARGET].prototype;
        }
        if (target) for (key in source) {
          sourceProperty = source[key];
          if (options.dontCallGetSet) {
            descriptor = getOwnPropertyDescriptor(target, key);
            targetProperty = descriptor && descriptor.value;
          } else targetProperty = target[key];
          FORCED = isForced(GLOBAL ? key : TARGET + (STATIC ? "." : "#") + key, options.forced);
          if (!FORCED && targetProperty !== void 0) {
            if (typeof sourceProperty == typeof targetProperty) continue;
            copyConstructorProperties(sourceProperty, targetProperty);
          }
          if (options.sham || targetProperty && targetProperty.sham) {
            createNonEnumerableProperty(sourceProperty, "sham", true);
          }
          defineBuiltIn(target, key, sourceProperty, options);
        }
      };
    }
  });

  // node_modules/core-js/internals/object-keys.js
  var require_object_keys = __commonJS({
    "node_modules/core-js/internals/object-keys.js"(exports, module) {
      "use strict";
      init_process();
      var internalObjectKeys = require_object_keys_internal();
      var enumBugKeys = require_enum_bug_keys();
      module.exports = Object.keys || function keys(O) {
        return internalObjectKeys(O, enumBugKeys);
      };
    }
  });

  // node_modules/core-js/internals/object-define-properties.js
  var require_object_define_properties = __commonJS({
    "node_modules/core-js/internals/object-define-properties.js"(exports) {
      "use strict";
      init_process();
      var DESCRIPTORS = require_descriptors();
      var V8_PROTOTYPE_DEFINE_BUG = require_v8_prototype_define_bug();
      var definePropertyModule = require_object_define_property();
      var anObject = require_an_object();
      var toIndexedObject = require_to_indexed_object();
      var objectKeys = require_object_keys();
      exports.f = DESCRIPTORS && !V8_PROTOTYPE_DEFINE_BUG ? Object.defineProperties : function defineProperties(O, Properties) {
        anObject(O);
        var props = toIndexedObject(Properties);
        var keys = objectKeys(Properties);
        var length = keys.length;
        var index = 0;
        var key;
        while (length > index) definePropertyModule.f(O, key = keys[index++], props[key]);
        return O;
      };
    }
  });

  // node_modules/core-js/internals/html.js
  var require_html = __commonJS({
    "node_modules/core-js/internals/html.js"(exports, module) {
      "use strict";
      init_process();
      var getBuiltIn = require_get_built_in();
      module.exports = getBuiltIn("document", "documentElement");
    }
  });

  // node_modules/core-js/internals/object-create.js
  var require_object_create = __commonJS({
    "node_modules/core-js/internals/object-create.js"(exports, module) {
      "use strict";
      init_process();
      var anObject = require_an_object();
      var definePropertiesModule = require_object_define_properties();
      var enumBugKeys = require_enum_bug_keys();
      var hiddenKeys = require_hidden_keys();
      var html = require_html();
      var documentCreateElement = require_document_create_element();
      var sharedKey = require_shared_key();
      var GT = ">";
      var LT = "<";
      var PROTOTYPE = "prototype";
      var SCRIPT = "script";
      var IE_PROTO = sharedKey("IE_PROTO");
      var EmptyConstructor = function() {
      };
      var scriptTag = function(content) {
        return LT + SCRIPT + GT + content + LT + "/" + SCRIPT + GT;
      };
      var NullProtoObjectViaActiveX = function(activeXDocument2) {
        activeXDocument2.write(scriptTag(""));
        activeXDocument2.close();
        var temp = activeXDocument2.parentWindow.Object;
        activeXDocument2 = null;
        return temp;
      };
      var NullProtoObjectViaIFrame = function() {
        var iframe = documentCreateElement("iframe");
        var JS = "java" + SCRIPT + ":";
        var iframeDocument;
        iframe.style.display = "none";
        html.appendChild(iframe);
        iframe.src = String(JS);
        iframeDocument = iframe.contentWindow.document;
        iframeDocument.open();
        iframeDocument.write(scriptTag("document.F=Object"));
        iframeDocument.close();
        return iframeDocument.F;
      };
      var activeXDocument;
      var NullProtoObject = function() {
        try {
          activeXDocument = new ActiveXObject("htmlfile");
        } catch (error) {
        }
        NullProtoObject = typeof document != "undefined" ? document.domain && activeXDocument ? NullProtoObjectViaActiveX(activeXDocument) : NullProtoObjectViaIFrame() : NullProtoObjectViaActiveX(activeXDocument);
        var length = enumBugKeys.length;
        while (length--) delete NullProtoObject[PROTOTYPE][enumBugKeys[length]];
        return NullProtoObject();
      };
      hiddenKeys[IE_PROTO] = true;
      module.exports = Object.create || function create(O, Properties) {
        var result;
        if (O !== null) {
          EmptyConstructor[PROTOTYPE] = anObject(O);
          result = new EmptyConstructor();
          EmptyConstructor[PROTOTYPE] = null;
          result[IE_PROTO] = O;
        } else result = NullProtoObject();
        return Properties === void 0 ? result : definePropertiesModule.f(result, Properties);
      };
    }
  });

  // node_modules/core-js/internals/add-to-unscopables.js
  var require_add_to_unscopables = __commonJS({
    "node_modules/core-js/internals/add-to-unscopables.js"(exports, module) {
      "use strict";
      init_process();
      var wellKnownSymbol = require_well_known_symbol();
      var create = require_object_create();
      var defineProperty = require_object_define_property().f;
      var UNSCOPABLES = wellKnownSymbol("unscopables");
      var ArrayPrototype = Array.prototype;
      if (ArrayPrototype[UNSCOPABLES] === void 0) {
        defineProperty(ArrayPrototype, UNSCOPABLES, {
          configurable: true,
          value: create(null)
        });
      }
      module.exports = function(key) {
        ArrayPrototype[UNSCOPABLES][key] = true;
      };
    }
  });

  // node_modules/core-js/modules/es.array.includes.js
  var require_es_array_includes = __commonJS({
    "node_modules/core-js/modules/es.array.includes.js"() {
      "use strict";
      init_process();
      var $ = require_export();
      var $includes = require_array_includes().includes;
      var fails = require_fails();
      var addToUnscopables = require_add_to_unscopables();
      var BROKEN_ON_SPARSE = fails(function() {
        return !Array(1).includes();
      });
      var BROKEN_ON_SPARSE_WITH_FROM_INDEX = fails(function() {
        return [, 1].includes(void 0, 1);
      });
      $({ target: "Array", proto: true, forced: BROKEN_ON_SPARSE || BROKEN_ON_SPARSE_WITH_FROM_INDEX }, {
        includes: function includes(el) {
          return $includes(this, el, arguments.length > 1 ? arguments[1] : void 0);
        }
      });
      addToUnscopables("includes");
    }
  });

  // node_modules/core-js/internals/is-array.js
  var require_is_array = __commonJS({
    "node_modules/core-js/internals/is-array.js"(exports, module) {
      "use strict";
      init_process();
      var classof = require_classof_raw();
      module.exports = Array.isArray || function isArray(argument) {
        return classof(argument) === "Array";
      };
    }
  });

  // node_modules/core-js/internals/is-raw-json.js
  var require_is_raw_json = __commonJS({
    "node_modules/core-js/internals/is-raw-json.js"(exports, module) {
      "use strict";
      init_process();
      var isObject = require_is_object();
      var getInternalState = require_internal_state().get;
      module.exports = function isRawJSON(O) {
        if (!isObject(O)) return false;
        var state = getInternalState(O);
        return !!state && state.type === "RawJSON";
      };
    }
  });

  // node_modules/core-js/internals/this-number-value.js
  var require_this_number_value = __commonJS({
    "node_modules/core-js/internals/this-number-value.js"(exports, module) {
      "use strict";
      init_process();
      var uncurryThis = require_function_uncurry_this();
      module.exports = uncurryThis(1.1.valueOf);
    }
  });

  // node_modules/core-js/internals/to-string-tag-support.js
  var require_to_string_tag_support = __commonJS({
    "node_modules/core-js/internals/to-string-tag-support.js"(exports, module) {
      "use strict";
      init_process();
      var wellKnownSymbol = require_well_known_symbol();
      var TO_STRING_TAG = wellKnownSymbol("toStringTag");
      var test = {};
      test[TO_STRING_TAG] = "z";
      module.exports = String(test) === "[object z]";
    }
  });

  // node_modules/core-js/internals/classof.js
  var require_classof = __commonJS({
    "node_modules/core-js/internals/classof.js"(exports, module) {
      "use strict";
      init_process();
      var TO_STRING_TAG_SUPPORT = require_to_string_tag_support();
      var isCallable = require_is_callable();
      var classofRaw = require_classof_raw();
      var wellKnownSymbol = require_well_known_symbol();
      var TO_STRING_TAG = wellKnownSymbol("toStringTag");
      var $Object = Object;
      var CORRECT_ARGUMENTS = classofRaw(/* @__PURE__ */ (function() {
        return arguments;
      })()) === "Arguments";
      var tryGet = function(it, key) {
        try {
          return it[key];
        } catch (error) {
        }
      };
      module.exports = TO_STRING_TAG_SUPPORT ? classofRaw : function(it) {
        var O, tag, result;
        return it === void 0 ? "Undefined" : it === null ? "Null" : typeof (tag = tryGet(O = $Object(it), TO_STRING_TAG)) == "string" ? tag : CORRECT_ARGUMENTS ? classofRaw(O) : (result = classofRaw(O)) === "Object" && isCallable(O.callee) ? "Arguments" : result;
      };
    }
  });

  // node_modules/core-js/internals/to-string.js
  var require_to_string = __commonJS({
    "node_modules/core-js/internals/to-string.js"(exports, module) {
      "use strict";
      init_process();
      var classof = require_classof();
      var $String = String;
      module.exports = function(argument) {
        if (classof(argument) === "Symbol") throw new TypeError("Cannot convert a Symbol value to a string");
        return $String(argument);
      };
    }
  });

  // node_modules/core-js/internals/parse-json-string.js
  var require_parse_json_string = __commonJS({
    "node_modules/core-js/internals/parse-json-string.js"(exports, module) {
      "use strict";
      init_process();
      var uncurryThis = require_function_uncurry_this();
      var hasOwn = require_has_own_property();
      var $SyntaxError = SyntaxError;
      var $parseInt = parseInt;
      var fromCharCode = String.fromCharCode;
      var at = uncurryThis("".charAt);
      var slice = uncurryThis("".slice);
      var exec = uncurryThis(/./.exec);
      var codePoints = {
        '\\"': '"',
        "\\\\": "\\",
        "\\/": "/",
        "\\b": "\b",
        "\\f": "\f",
        "\\n": "\n",
        "\\r": "\r",
        "\\t": "	"
      };
      var IS_4_HEX_DIGITS = /^[\da-f]{4}$/i;
      var IS_C0_CONTROL_CODE = /^[\u0000-\u001F]$/;
      module.exports = function(source, i) {
        var unterminated = true;
        var value = "";
        while (i < source.length) {
          var chr = at(source, i);
          if (chr === "\\") {
            var twoChars = slice(source, i, i + 2);
            if (hasOwn(codePoints, twoChars)) {
              value += codePoints[twoChars];
              i += 2;
            } else if (twoChars === "\\u") {
              i += 2;
              var fourHexDigits = slice(source, i, i + 4);
              if (!exec(IS_4_HEX_DIGITS, fourHexDigits)) throw new $SyntaxError("Bad Unicode escape at: " + i);
              value += fromCharCode($parseInt(fourHexDigits, 16));
              i += 4;
            } else throw new $SyntaxError('Unknown escape sequence: "' + twoChars + '"');
          } else if (chr === '"') {
            unterminated = false;
            i++;
            break;
          } else {
            if (exec(IS_C0_CONTROL_CODE, chr)) throw new $SyntaxError("Bad control character in string literal at: " + i);
            value += chr;
            i++;
          }
        }
        if (unterminated) throw new $SyntaxError("Unterminated string at: " + i);
        return { value, end: i };
      };
    }
  });

  // node_modules/core-js/internals/native-raw-json.js
  var require_native_raw_json = __commonJS({
    "node_modules/core-js/internals/native-raw-json.js"(exports, module) {
      "use strict";
      init_process();
      var fails = require_fails();
      module.exports = !fails(function() {
        var unsafeInt = "9007199254740993";
        var raw = JSON.rawJSON(unsafeInt);
        return !JSON.isRawJSON(raw) || JSON.stringify(raw) !== unsafeInt;
      });
    }
  });

  // node_modules/core-js/modules/es.json.stringify.js
  var require_es_json_stringify = __commonJS({
    "node_modules/core-js/modules/es.json.stringify.js"() {
      "use strict";
      init_process();
      var $ = require_export();
      var getBuiltIn = require_get_built_in();
      var call = require_function_call();
      var uncurryThis = require_function_uncurry_this();
      var fails = require_fails();
      var isArray = require_is_array();
      var isCallable = require_is_callable();
      var isObject = require_is_object();
      var create = require_object_create();
      var isRawJSON = require_is_raw_json();
      var isSymbol = require_is_symbol();
      var classof = require_classof_raw();
      var thisNumberValue = require_this_number_value();
      var includes = require_array_includes().includes;
      var hasOwn = require_has_own_property();
      var toString = require_to_string();
      var parseJSONString = require_parse_json_string();
      var uid = require_uid();
      var NATIVE_SYMBOL = require_symbol_constructor_detection();
      var NATIVE_RAW_JSON = require_native_raw_json();
      var $String = String;
      var $TypeError = TypeError;
      var $stringify = getBuiltIn("JSON", "stringify");
      var $BigInt = getBuiltIn("BigInt");
      var stringValueOf = uncurryThis("".valueOf);
      var booleanValueOf = uncurryThis(true.valueOf);
      var bigIntValueOf = $BigInt && uncurryThis($BigInt.prototype.valueOf);
      var exec = uncurryThis(/./.exec);
      var charAt = uncurryThis("".charAt);
      var charCodeAt = uncurryThis("".charCodeAt);
      var replace = uncurryThis("".replace);
      var slice = uncurryThis("".slice);
      var push = uncurryThis([].push);
      var pop = uncurryThis([].pop);
      var numberToString = uncurryThis(1.1.toString);
      var surrogates = /[\uD800-\uDFFF]/g;
      var leadingSurrogates = /^[\uD800-\uDBFF]$/;
      var trailingSurrogates = /^[\uDC00-\uDFFF]$/;
      var digits = /^\d+$/;
      var RAW_MARK = uid();
      var KEY_MARK = uid();
      var END_MARK = uid();
      var RAW_MARK_LENGTH = RAW_MARK.length;
      var KEY_MARK_LENGTH = KEY_MARK.length;
      var WRONG_SYMBOLS_CONVERSION = !NATIVE_SYMBOL || fails(function() {
        var symbol = getBuiltIn("Symbol")("stringify detection");
        return $stringify([symbol]) !== "[null]" || $stringify({ a: symbol }) !== "{}" || $stringify(Object(symbol)) !== "{}";
      });
      var ILL_FORMED_UNICODE = fails(function() {
        return $stringify("\uDF06\uD834") !== '"\\udf06\\ud834"' || $stringify("\uDEAD") !== '"\\udead"';
      });
      var isRawJSONValue = NATIVE_RAW_JSON ? getBuiltIn("JSON", "isRawJSON") : isRawJSON;
      var stringifyWithProperSymbolsConversion = WRONG_SYMBOLS_CONVERSION ? function(it, replacer, space) {
        return $stringify(it, function(key, value) {
          var replaced = call(replacer, this, key, value);
          if (!isSymbol(replaced)) return replaced;
        }, space);
      } : $stringify;
      var fixIllFormedJSON = function(match, offset, string) {
        var prev = charAt(string, offset - 1);
        var next = charAt(string, offset + 1);
        if (exec(leadingSurrogates, match) && !exec(trailingSurrogates, next) || exec(trailingSurrogates, match) && !exec(leadingSurrogates, prev)) {
          return "\\u" + numberToString(charCodeAt(match, 0), 16);
        }
        return match;
      };
      var getPropertyList = function(replacer) {
        if (!isArray(replacer)) return;
        var rawLength = replacer.length;
        var propertyList = [];
        var addedKeys = create(null);
        for (var i = 0; i < rawLength; i++) {
          var element = replacer[i];
          var key;
          if (typeof element == "string") key = element;
          else if (typeof element == "number" || classof(element) === "Number" || classof(element) === "String") key = toString(element);
          else continue;
          if (!hasOwn(addedKeys, key)) {
            addedKeys[key] = true;
            push(propertyList, key);
          }
        }
        return propertyList;
      };
      var hasInternalSlot = function(valueOf, it) {
        try {
          valueOf(it);
          return true;
        } catch (error) {
          return false;
        }
      };
      var isBoxedPrimitive = function(it) {
        var kind = classof(it);
        return kind === "Number" && hasInternalSlot(thisNumberValue, it) || kind === "String" && hasInternalSlot(stringValueOf, it) || kind === "Boolean" && hasInternalSlot(booleanValueOf, it) || !!bigIntValueOf && kind === "BigInt" && hasInternalSlot(bigIntValueOf, it);
      };
      var isSerializedAsObject = function(it) {
        if (!isObject(it) || isCallable(it) || isArray(it)) return false;
        try {
          return !isBoxedPrimitive(it);
        } catch (error) {
          return true;
        }
      };
      var createElementHolder = function(holder, key) {
        return {
          toJSON: function() {
            var element = holder[key];
            if (isObject(element) || typeof element == "bigint") {
              var elementToJSON = element.toJSON;
              if (isCallable(elementToJSON)) element = call(elementToJSON, element, key);
            }
            return element;
          }
        };
      };
      var getKeyPrefix = function(propertyList) {
        for (var i = 0, length = propertyList.length; i < length; i++) {
          if (exec(digits, propertyList[i])) return KEY_MARK;
        }
        return "";
      };
      var createOrderedObject = function(value, propertyList, keyPrefix) {
        var ordered = create(null);
        for (var i = 0, length = propertyList.length; i < length; i++) {
          var key = propertyList[i];
          ordered[keyPrefix + key] = createElementHolder(value, key);
        }
        ordered[END_MARK] = null;
        return ordered;
      };
      if ($stringify) $({ target: "JSON", stat: true, arity: 3, forced: WRONG_SYMBOLS_CONVERSION || ILL_FORMED_UNICODE || !NATIVE_RAW_JSON }, {
        stringify: function stringify(text2, replacer, space) {
          var replacerFunction = isCallable(replacer) ? replacer : void 0;
          var propertyList = replacerFunction ? void 0 : getPropertyList(replacer);
          var keyPrefix = propertyList && getKeyPrefix(propertyList);
          var rawStrings = [];
          var openObjects = [];
          var parentOrdered = [];
          var currentOrdered;
          var marked = false;
          var root = true;
          var json = stringifyWithProperSymbolsConversion(text2, function(key, value) {
            key = $String(key);
            if (propertyList) {
              if (key === END_MARK) {
                pop(openObjects);
                currentOrdered = pop(parentOrdered);
                return;
              }
              if (root) root = false;
              else if (this !== currentOrdered && !isArray(this) && !includes(propertyList, key)) return;
            } else if (replacerFunction) value = call(replacerFunction, this, key, value);
            if (isRawJSONValue(value)) {
              if (NATIVE_RAW_JSON) return value;
              marked = true;
              return RAW_MARK + (push(rawStrings, value.rawJSON) - 1);
            }
            if (propertyList && isSerializedAsObject(value)) {
              if (includes(openObjects, value)) throw new $TypeError("Converting circular structure to JSON");
              var ordered = createOrderedObject(value, propertyList, keyPrefix);
              push(openObjects, value);
              push(parentOrdered, currentOrdered);
              currentOrdered = ordered;
              if (keyPrefix) marked = true;
              return ordered;
            }
            return value;
          }, space);
          if (typeof json != "string") return json;
          if (ILL_FORMED_UNICODE) json = replace(json, surrogates, fixIllFormedJSON);
          if (!marked) return json;
          var result = "";
          var length = json.length;
          for (var i = 0; i < length; i++) {
            var chr = charAt(json, i);
            if (chr === '"') {
              var end = parseJSONString(json, ++i).end - 1;
              var string = slice(json, i, end);
              if (slice(string, 0, RAW_MARK_LENGTH) === RAW_MARK) result += rawStrings[slice(string, RAW_MARK_LENGTH)];
              else if (slice(string, 0, KEY_MARK_LENGTH) === KEY_MARK) result += '"' + slice(string, KEY_MARK_LENGTH) + '"';
              else result += '"' + string + '"';
              i = end;
            } else result += chr;
          }
          return result;
        }
      });
    }
  });

  // js-build-tools-cjs:dist/components/macro/responsiveTable.js
  var require_responsiveTable = __commonJS({
    "js-build-tools-cjs:dist/components/macro/responsiveTable.js"(exports) {
      "use strict";
      init_process();
      Object.defineProperty(exports, "__esModule", {
        value: true
      });
      exports.responsiveTable = void 0;
      var {
        table,
        tableBody,
        tableData,
        tableHead,
        tableHeading,
        tableRow,
        text: text2,
        style
      } = treeloomComponents;
      var tableStyle = "/* \nMax width before this PARTICULAR table gets nasty\nThis query will take effect for any screen smaller than 760px\nand also iPads specifically.\n*/\n@media \nonly screen and (max-width: 760px),\n(min-device-width: 768px) and (max-device-width: 1024px)  {\n";
      var addLabelStyle = (label, index, tableId) => `	.${tableId} td:nth-of-type(${index}):before { content: "${label}"; }
`;
      var responsiveTable = (tableRows = [], tableHeadings = [], tableClass = "") => {
        let headingCount = 1;
        let styles = tableStyle;
        const tableId = "table_" + (100 + Math.floor(Math.random() * 899));
        const tableHeadItem = tableHead([tableRow(tableHeadings.map((heading2) => {
          styles += addLabelStyle(heading2.text, headingCount++, tableId);
          return tableHeading([text2(heading2.text)], heading2.className);
        }))]);
        return {
          table: table([tableHeadItem, tableBody(tableRows.map((rowItem) => tableRow(rowItem.data.map((data) => tableData([text2(data.text)], data.className)), rowItem.className)))], `${tableClass} ${tableId}`),
          style: style(`${styles}}`)
        };
      };
      exports.responsiveTable = responsiveTable;
    }
  });

  // js-build-tools-cjs:dist/components/templates/musclePriorityList.js
  var require_musclePriorityList = __commonJS({
    "js-build-tools-cjs:dist/components/templates/musclePriorityList.js"(exports) {
      "use strict";
      init_process();
      Object.defineProperty(exports, "__esModule", {
        value: true
      });
      exports.musclePriorityList = void 0;
      var _responsiveTable = require_responsiveTable();
      var formatDaysSinceWorked = (daysSinceLastWorked) => daysSinceLastWorked === Infinity || daysSinceLastWorked === null ? "Never" : `${daysSinceLastWorked}`;
      var status = (row) => {
        if (row.needsPriority) return "Needs priority";
        if (row.weeklySets >= row.weeklyTarget) return "Target met";
        return "Recovering";
      };
      var musclePriorityList = (priorityRows = []) => (0, _responsiveTable.responsiveTable)(priorityRows.map((row) => ({
        data: [{
          text: row.name,
          className: ""
        }, {
          text: formatDaysSinceWorked(row.daysSinceLastWorked),
          className: ""
        }, {
          text: `${row.weeklySets} / ${row.weeklyTarget}`,
          className: ""
        }, {
          text: status(row),
          className: ""
        }],
        className: row.needsPriority ? "needs-priority" : ""
      })), [{
        text: "Muscle",
        className: ""
      }, {
        text: "Days Since Worked",
        className: ""
      }, {
        text: "Weighted Sets (7 days)",
        className: ""
      }, {
        text: "Status",
        className: ""
      }]);
      exports.musclePriorityList = musclePriorityList;
    }
  });

  // js-build-tools-cjs:dist/components/templates/exercisePicker.js
  var require_exercisePicker = __commonJS({
    "js-build-tools-cjs:dist/components/templates/exercisePicker.js"(exports) {
      "use strict";
      init_process();
      Object.defineProperty(exports, "__esModule", {
        value: true
      });
      exports.wireExercisePickerEvents = exports.exercisePicker = void 0;
      var {
        div,
        select: select2,
        option: option2
      } = treeloomComponents;
      var exercisePicker = (priorityRows = []) => {
        const muscleSelect = select2(priorityRows.map((row) => option2(String(row.muscleId), row.name)));
        const exerciseSelect = select2([option2("", "Pick a muscle first")], "", {
          disabled: true
        });
        return {
          container: div([muscleSelect, exerciseSelect], "exercise-picker"),
          muscleSelect,
          exerciseSelect
        };
      };
      exports.exercisePicker = exercisePicker;
      var wireExercisePickerEvents = (picker2, onMuscleChange2 = () => {
      }, onExerciseChange2 = () => {
      }) => {
        treeloom.fullAddEventListener("change", () => onMuscleChange2(picker2.muscleSelect.element.value), "onMuscleChange", null, null, picker2.muscleSelect);
        treeloom.fullAddEventListener("change", () => onExerciseChange2(picker2.exerciseSelect.element.value), "onExerciseChange", null, null, picker2.exerciseSelect);
      };
      exports.wireExercisePickerEvents = wireExercisePickerEvents;
    }
  });

  // core/src/units/readWeightText.ts
  var readWeightText_exports = {};
  __export(readWeightText_exports, {
    readWeightText: () => readWeightText
  });
  var readWeightText;
  var init_readWeightText = __esm({
    "core/src/units/readWeightText.ts"() {
      "use strict";
      init_process();
      readWeightText = (text2) => {
        const value = text2.trim();
        const weight = value.match(/^(?:(\d+)\s*x\s*)?(\d+(?:\.\d+)?)\s*(lbs?|kgs?)$/i);
        if (weight) {
          const unit = /^kg/i.test(weight[3] ?? "") ? "kg" : "lbs";
          return { weight: { amount: Number(weight[2]) * Number(weight[1] || 1), unit }, seconds: null };
        }
        const clock = value.match(/^(\d+):(\d{2})$/);
        if (clock) {
          return { weight: null, seconds: Number(clock[1]) * 60 + Number(clock[2]) };
        }
        const seconds = value.match(/^(\d+)\s*(?:seconds?|secs?|s)$/i);
        if (seconds) {
          return { weight: null, seconds: Number(seconds[1]) };
        }
        return { weight: null, seconds: null };
      };
    }
  });

  // core/src/units/workoutWeight.ts
  var workoutWeight_exports = {};
  __export(workoutWeight_exports, {
    workoutWeight: () => workoutWeight
  });
  var workoutWeight;
  var init_workoutWeight = __esm({
    "core/src/units/workoutWeight.ts"() {
      "use strict";
      init_process();
      init_readWeightText();
      workoutWeight = (workout) => {
        if (workout.weight !== void 0 && workout.weight !== null && String(workout.weight).trim() !== "") {
          return { amount: Number(workout.weight), unit: workout.unit || "lbs" };
        }
        return readWeightText(workout.weight_effort || "").weight;
      };
    }
  });

  // core/src/units/convertWeight.ts
  var convertWeight_exports = {};
  __export(convertWeight_exports, {
    KG_PER_LB: () => KG_PER_LB,
    WEIGHT_UNITS: () => WEIGHT_UNITS,
    convertWeight: () => convertWeight
  });
  var KG_PER_LB, WEIGHT_UNITS, convertWeight;
  var init_convertWeight = __esm({
    "core/src/units/convertWeight.ts"() {
      "use strict";
      init_process();
      KG_PER_LB = 0.45359237;
      WEIGHT_UNITS = ["kg", "lbs"];
      convertWeight = (amount, from, to) => {
        if (from === to) return amount;
        return from === "lbs" ? amount * KG_PER_LB : amount / KG_PER_LB;
      };
    }
  });

  // core/src/units/formatAmount.ts
  var formatAmount;
  var init_formatAmount = __esm({
    "core/src/units/formatAmount.ts"() {
      "use strict";
      init_process();
      formatAmount = (amount) => String(Math.round(amount * 10) / 10);
    }
  });

  // core/src/units/showWeight.ts
  var showWeight_exports = {};
  __export(showWeight_exports, {
    showWeight: () => showWeight
  });
  var showWeight;
  var init_showWeight = __esm({
    "core/src/units/showWeight.ts"() {
      "use strict";
      init_process();
      init_convertWeight();
      init_formatAmount();
      showWeight = (weight, preferredUnit2) => {
        if (!weight) {
          return null;
        }
        const entered = `${formatAmount(weight.amount)} ${weight.unit}`;
        if (weight.unit === preferredUnit2) {
          return { text: entered, entered: null };
        }
        return { text: `${formatAmount(convertWeight(weight.amount, weight.unit, preferredUnit2))} ${preferredUnit2}`, entered };
      };
    }
  });

  // core/src/units/formatSeconds.ts
  var formatSeconds_exports = {};
  __export(formatSeconds_exports, {
    formatSeconds: () => formatSeconds
  });
  var formatSeconds;
  var init_formatSeconds = __esm({
    "core/src/units/formatSeconds.ts"() {
      "use strict";
      init_process();
      formatSeconds = (seconds) => `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, "0")}`;
    }
  });

  // js-build-tools-cjs:dist/components/templates/lastSessionDisplay.js
  var require_lastSessionDisplay = __commonJS({
    "js-build-tools-cjs:dist/components/templates/lastSessionDisplay.js"(exports) {
      "use strict";
      init_process();
      Object.defineProperty(exports, "__esModule", {
        value: true
      });
      exports.lastSessionDisplay = exports.formatLastSession = void 0;
      var _workoutWeight2 = (init_workoutWeight(), __toCommonJS(workoutWeight_exports));
      var _showWeight = (init_showWeight(), __toCommonJS(showWeight_exports));
      var _formatSeconds2 = (init_formatSeconds(), __toCommonJS(formatSeconds_exports));
      var {
        div,
        text: text2
      } = treeloomComponents;
      var formatLastSession = (session, preferredUnit2 = "kg") => {
        if (!session) return "No previous session for this exercise yet.";
        const shown = (0, _showWeight.showWeight)((0, _workoutWeight2.workoutWeight)(session), preferredUnit2);
        const effort = shown ? shown.entered ? `${shown.text} (${shown.entered})` : shown.text : session.seconds ? `held ${(0, _formatSeconds2.formatSeconds)(session.seconds)}` : "no weight recorded";
        const work = session.reps ? `${session.sets}x${session.reps}` : `${session.sets} sets`;
        return `Last time: ${effort}, ${work} on ${session.date}`;
      };
      exports.formatLastSession = formatLastSession;
      var lastSessionDisplay = (session = null, preferredUnit2 = "kg") => div([text2(formatLastSession(session, preferredUnit2))], "last-session");
      exports.lastSessionDisplay = lastSessionDisplay;
    }
  });

  // core/src/dates/localDate.ts
  var localDate_exports = {};
  __export(localDate_exports, {
    localDate: () => localDate
  });
  var localDate;
  var init_localDate = __esm({
    "core/src/dates/localDate.ts"() {
      "use strict";
      init_process();
      localDate = (date = /* @__PURE__ */ new Date()) => {
        if (!date) {
          date = /* @__PURE__ */ new Date();
        }
        return [
          date.getFullYear(),
          String(date.getMonth() + 1).padStart(2, "0"),
          String(date.getDate()).padStart(2, "0")
        ].join("-");
      };
    }
  });

  // js-build-tools-cjs:dist/components/templates/logWorkoutForm.js
  var require_logWorkoutForm = __commonJS({
    "js-build-tools-cjs:dist/components/templates/logWorkoutForm.js"(exports) {
      "use strict";
      init_process();
      Object.defineProperty(exports, "__esModule", {
        value: true
      });
      exports.wireLogWorkoutFormEvents = exports.readFormValues = exports.logWorkoutForm = void 0;
      var _localDate2 = (init_localDate(), __toCommonJS(localDate_exports));
      var _readWeightText = (init_readWeightText(), __toCommonJS(readWeightText_exports));
      var {
        div,
        input,
        button,
        select: select2,
        option: option2
      } = treeloomComponents;
      var logWorkoutForm = () => {
        const weightInput = input("number", "", null, [], void 0, {
          placeholder: "Weight",
          min: "0",
          step: "any"
        });
        const unitSelect = select2([option2("kg", "kg"), option2("lbs", "lbs")], "", {
          "aria-label": "Unit the equipment uses"
        });
        const secondsInput = input("text", "", null, [], void 0, {
          placeholder: "Time for holds (m:ss)"
        });
        const setsInput = input("number", "", null, [], void 0, {
          placeholder: "Sets",
          min: "0"
        });
        const repsInput = input("number", "", null, [], void 0, {
          placeholder: "Reps",
          min: "0"
        });
        const noteInput = input("text", "", null, [], void 0, {
          placeholder: "Notes (optional)"
        });
        const dateInput = input("date", "", (0, _localDate2.localDate)());
        const submitButton = button("Log this workout");
        const updateButton = button("Update last entry");
        return {
          container: div([weightInput, unitSelect, secondsInput, setsInput, repsInput, noteInput, dateInput, submitButton, updateButton], "log-workout-form"),
          weightInput,
          unitSelect,
          secondsInput,
          setsInput,
          repsInput,
          noteInput,
          dateInput,
          submitButton,
          updateButton
        };
      };
      exports.logWorkoutForm = logWorkoutForm;
      var readFormValues = (form) => ({
        weight: form.weightInput.element.value,
        unit: form.unitSelect.element.value,
        seconds: (0, _readWeightText.readWeightText)(form.secondsInput.element.value).seconds ?? "",
        sets: form.setsInput.element.value,
        reps: form.repsInput.element.value,
        note: form.noteInput.element.value,
        date: form.dateInput.element.value
      });
      exports.readFormValues = readFormValues;
      var wireLogWorkoutFormEvents = (form, onSubmit = () => {
      }, onUpdate = () => {
      }) => {
        treeloom.fullAddEventListener("click", () => onSubmit(readFormValues(form)), "onLogWorkout", null, null, form.submitButton);
        treeloom.fullAddEventListener("click", () => onUpdate(readFormValues(form)), "onUpdateWorkout", null, null, form.updateButton);
      };
      exports.wireLogWorkoutFormEvents = wireLogWorkoutFormEvents;
    }
  });

  // js-build-tools-cjs:dist/components/templates/addExerciseForm.js
  var require_addExerciseForm = __commonJS({
    "js-build-tools-cjs:dist/components/templates/addExerciseForm.js"(exports) {
      "use strict";
      init_process();
      Object.defineProperty(exports, "__esModule", {
        value: true
      });
      exports.wireAddExerciseFormEvents = exports.readAddExerciseValues = exports.addExerciseForm = void 0;
      var {
        div,
        input,
        select: select2,
        option: option2,
        button
      } = treeloomComponents;
      var addExerciseForm = (muscles = []) => {
        const nameInput = input("text", "", null, [], void 0, {
          placeholder: "Exercise name"
        });
        const descriptionInput = input("text", "", null, [], void 0, {
          placeholder: "Description (optional)"
        });
        const muscleOptions = () => muscles.map((muscle) => option2(String(muscle.muscleId), muscle.name));
        const selectSize = String(Math.min(muscles.length, 6) || 1);
        const primaryMusclesSelect = select2(muscleOptions(), "", {
          multiple: true,
          size: selectSize
        });
        const secondaryMusclesSelect = select2(muscleOptions(), "", {
          multiple: true,
          size: selectSize
        });
        const submitButton = button("Add exercise");
        return {
          container: div([nameInput, descriptionInput, primaryMusclesSelect, secondaryMusclesSelect, submitButton], "add-exercise-form"),
          nameInput,
          descriptionInput,
          primaryMusclesSelect,
          secondaryMusclesSelect,
          submitButton
        };
      };
      exports.addExerciseForm = addExerciseForm;
      var selectedValues = (selectItem) => Array.from(selectItem.element.selectedOptions).map((option3) => option3.value);
      var readAddExerciseValues = (form) => ({
        name: form.nameInput.element.value,
        description: form.descriptionInput.element.value,
        primaryMuscleIds: selectedValues(form.primaryMusclesSelect),
        secondaryMuscleIds: selectedValues(form.secondaryMusclesSelect)
      });
      exports.readAddExerciseValues = readAddExerciseValues;
      var wireAddExerciseFormEvents = (form, onSubmit = () => {
      }) => {
        treeloom.fullAddEventListener("click", () => onSubmit(readAddExerciseValues(form)), "onAddExercise", null, null, form.submitButton);
      };
      exports.wireAddExerciseFormEvents = wireAddExerciseFormEvents;
    }
  });

  // core/src/dates/parseDate.ts
  var parseDate_exports = {};
  __export(parseDate_exports, {
    parseDate: () => parseDate
  });
  var parseDate;
  var init_parseDate = __esm({
    "core/src/dates/parseDate.ts"() {
      "use strict";
      init_process();
      init_localDate();
      parseDate = (text2) => {
        const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text2);
        if (!match) return null;
        const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
        return localDate(date) === text2 ? date : null;
      };
    }
  });

  // js-build-tools-cjs:dist/components/templates/plannedDays.js
  var require_plannedDays = __commonJS({
    "js-build-tools-cjs:dist/components/templates/plannedDays.js"(exports) {
      "use strict";
      init_process();
      Object.defineProperty(exports, "__esModule", {
        value: true
      });
      exports.plannedDays = exports.formatPlannedExercise = exports.formatPlannedDay = void 0;
      var _workoutWeight2 = (init_workoutWeight(), __toCommonJS(workoutWeight_exports));
      var _showWeight = (init_showWeight(), __toCommonJS(showWeight_exports));
      var _parseDate = (init_parseDate(), __toCommonJS(parseDate_exports));
      var {
        element,
        heading: heading2,
        listItem,
        paragraph,
        text: text2,
        unorderedList
      } = treeloomComponents;
      var WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
      var formatPlannedDay = ({
        date,
        week,
        kind
      }) => {
        const parsed = (0, _parseDate.parseDate)(date);
        const weekday = parsed ? `${WEEKDAYS[parsed.getDay()]} ` : "";
        return `${weekday}${date}, week ${week} (${kind})`;
      };
      exports.formatPlannedDay = formatPlannedDay;
      var formatPlannedExercise = (exercise, preferredUnit2 = "kg") => {
        const shown = (0, _showWeight.showWeight)((0, _workoutWeight2.workoutWeight)(exercise), preferredUnit2);
        const load = shown ? ` at ${shown.entered ? `${shown.text} (${shown.entered})` : shown.text}` : "";
        return `${exercise.name}: ${exercise.sets}x${exercise.reps}${load}`;
      };
      exports.formatPlannedExercise = formatPlannedExercise;
      var plannedDays = (days = [], preferredUnit2 = "kg") => element("section", [heading2(2, [text2("Next planned workouts")]), ...days.length ? days.map((day) => element("article", [heading2(3, [text2(formatPlannedDay(day))]), unorderedList(day.exercises.map((exercise) => listItem([text2(formatPlannedExercise(exercise, preferredUnit2))])))])) : [paragraph("No saved plan yet. Make one with npm run plan -- --save.")]], "planned-days", {
        "aria-label": "Next planned workouts"
      });
      exports.plannedDays = plannedDays;
    }
  });

  // js-build-tools-cjs:dist/data/musclePriority.js
  var require_musclePriority = __commonJS({
    "js-build-tools-cjs:dist/data/musclePriority.js"(exports) {
      "use strict";
      init_process();
      Object.defineProperty(exports, "__esModule", {
        value: true
      });
      exports.musclePriority = void 0;
      var _localDate2 = (init_localDate(), __toCommonJS(localDate_exports));
      var MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1e3;
      var RECOVERY_DAYS = 3;
      var WEEKLY_SET_TARGET = 10;
      var WORKED_DAY_SETS = 1;
      var dayNumber = (date) => {
        const [year, month, day] = date.split("-").map(Number);
        return Date.UTC(year, month - 1, day) / MILLISECONDS_PER_DAY;
      };
      var musclePriority = (muscles = [], workoutsWithMuscles = [], today = /* @__PURE__ */ new Date(), {
        weeklyTarget = WEEKLY_SET_TARGET
      } = {}) => {
        const stats = {};
        const parentIds = new Set(muscles.filter((muscle) => muscle.parent_id).map((muscle) => String(muscle.parent_id)));
        const byId = new Map(muscles.map((muscle) => [String(muscle._id), muscle]));
        muscles.forEach((muscle) => {
          if (parentIds.has(String(muscle._id))) return;
          stats[muscle._id] = {
            muscle,
            setsByDay: /* @__PURE__ */ new Map()
          };
        });
        const todayNumber = dayNumber((0, _localDate2.localDate)(today));
        const weekStart = todayNumber - 6;
        workoutsWithMuscles.forEach((workout) => {
          const workoutDate = dayNumber(workout.date);
          if (workoutDate > todayNumber) {
            return;
          }
          const sets = workout.sets ?? 1;
          (workout.muscles || []).forEach((muscle) => {
            const stat = stats[muscle._id];
            if (!stat) {
              return;
            }
            const weighted = sets * (muscle.rank ?? 100) / 100;
            stat.setsByDay.set(workoutDate, (stat.setsByDay.get(workoutDate) || 0) + weighted);
          });
        });
        return Object.values(stats).map(({
          muscle,
          setsByDay
        }) => {
          const workedDays = [...setsByDay].filter(([, sets]) => sets >= WORKED_DAY_SETS).map(([day]) => day);
          const lastWorkedDate = workedDays.length ? Math.max(...workedDays) : null;
          const daysSinceLastWorked = lastWorkedDate !== null ? todayNumber - lastWorkedDate : Infinity;
          const weeklySets = [...setsByDay].filter(([day]) => day >= weekStart).reduce((total, [, sets]) => total + sets, 0);
          const parent = muscle.parent_id ? byId.get(String(muscle.parent_id)) : null;
          return {
            muscleId: muscle._id,
            name: parent ? `${parent.name}: ${muscle.name}` : muscle.name,
            group: parent ? parent.name : muscle.name,
            daysSinceLastWorked,
            timesWorkedThisWeek: workedDays.filter((day) => day >= weekStart).length,
            weeklySets: Math.round(weeklySets * 10) / 10,
            weeklyTarget,
            needsPriority: daysSinceLastWorked >= RECOVERY_DAYS && weeklySets < weeklyTarget
          };
        }).sort((first, second) => {
          if (first.needsPriority !== second.needsPriority) {
            return first.needsPriority ? -1 : 1;
          }
          if (first.weeklySets !== second.weeklySets) {
            return first.weeklySets - second.weeklySets;
          }
          return second.daysSinceLastWorked - first.daysSinceLastWorked;
        });
      };
      exports.musclePriority = musclePriority;
    }
  });

  // js-build-tools-cjs:dist/data/reads.js
  var require_reads = __commonJS({
    "js-build-tools-cjs:dist/data/reads.js"(exports) {
      "use strict";
      init_process();
      Object.defineProperty(exports, "__esModule", {
        value: true
      });
      exports.createReads = void 0;
      var _musclePriority = require_musclePriority();
      var createReads = ({
        query,
        quote
      }) => {
        const quoteId = (id) => id === void 0 || id === null ? id : quote(String(id));
        const getMusclePriority = async (today = /* @__PURE__ */ new Date()) => {
          const [[muscles], [workouts], [links]] = await Promise.all([query("read muscles"), query("read workouts"), query("read exercise_muscle")]);
          const musclesByExercise = /* @__PURE__ */ new Map();
          links.forEach((link) => {
            const key = String(link.exercise_id);
            if (!musclesByExercise.has(key)) musclesByExercise.set(key, []);
            musclesByExercise.get(key).push({
              _id: String(link.muscle_id),
              rank: link.muscle_rank
            });
          });
          const workoutsWithMuscles = workouts.map((workout) => ({
            ...workout,
            muscles: musclesByExercise.get(String(workout.exercise_id)) || []
          }));
          return (0, _musclePriority.musclePriority)(muscles, workoutsWithMuscles, today);
        };
        const getExercisesForMuscle = async (muscleId) => {
          const queryString = `read exercise_muscle.exercises on exercise_muscle.exercise_id = exercises._id where muscle_id = ${quoteId(muscleId)}`;
          const [rows] = await query(queryString);
          return rows.filter((row) => row.exercises.length).sort((first, second) => second.muscle_rank - first.muscle_rank || first.exercises[0].name.localeCompare(second.exercises[0].name)).map((row) => row.exercises[0]);
        };
        const getLastSession = async (exerciseId) => {
          const queryString = `read workouts where exercise_id = ${quoteId(exerciseId)} sort date desc limit 1`;
          const [rows] = await query(queryString);
          return rows[0] ?? null;
        };
        const getPlannedDays = async (from, days = 2) => {
          const [plans] = await query("read plans where status = 'active'");
          if (!plans.length) return [];
          const [[workouts], [exercises]] = await Promise.all([query(`read planned_workouts where plan_id = ${quoteId(plans[0]._id)}`), query("read exercises")]);
          const names = new Map(exercises.map((exercise) => [String(exercise._id), exercise.name]));
          const byDate = /* @__PURE__ */ new Map();
          workouts.filter((workout) => workout.date >= from).sort((first, second) => first.date.localeCompare(second.date) || first.order - second.order).forEach((workout) => {
            if (!byDate.has(workout.date)) byDate.set(workout.date, {
              date: workout.date,
              week: workout.week,
              kind: workout.kind,
              exercises: []
            });
            byDate.get(workout.date).exercises.push({
              ...workout,
              name: names.get(String(workout.exercise_id)) || "Unknown exercise"
            });
          });
          return [...byDate.values()].slice(0, days);
        };
        return {
          quoteId,
          getMusclePriority,
          getExercisesForMuscle,
          getLastSession,
          getPlannedDays
        };
      };
      exports.createReads = createReads;
    }
  });

  // js-build-tools-cjs:dist/data/browserReads.js
  var require_browserReads = __commonJS({
    "js-build-tools-cjs:dist/data/browserReads.js"(exports) {
      "use strict";
      init_process();
      Object.defineProperty(exports, "__esModule", {
        value: true
      });
      exports.getPlannedDays = exports.getMusclePriority = exports.getLastSession = exports.getExercisesForMuscle = void 0;
      var _reads = require_reads();
      jsonFsQuery.configure({
        databasePath: "database/",
        fetchOptions: {
          cache: "no-cache"
        }
      });
      var {
        getMusclePriority,
        getExercisesForMuscle,
        getLastSession,
        getPlannedDays
      } = (0, _reads.createReads)(jsonFsQuery);
      exports.getPlannedDays = getPlannedDays;
      exports.getLastSession = getLastSession;
      exports.getExercisesForMuscle = getExercisesForMuscle;
      exports.getMusclePriority = getMusclePriority;
    }
  });

  // core/src/units/defaultUnit.ts
  var defaultUnit_exports = {};
  __export(defaultUnit_exports, {
    defaultUnit: () => defaultUnit
  });
  var defaultUnit;
  var init_defaultUnit = __esm({
    "core/src/units/defaultUnit.ts"() {
      "use strict";
      init_process();
      defaultUnit = (locale = "") => /-(US|LR|MM)\b/i.test(locale) ? "lbs" : "kg";
    }
  });

  // js-build-tools-cjs:dist/index.js
  init_process();
  require_es_array_includes();
  require_es_json_stringify();
  var _musclePriorityList = require_musclePriorityList();
  var _exercisePicker = require_exercisePicker();
  var _lastSessionDisplay = require_lastSessionDisplay();
  var _logWorkoutForm = require_logWorkoutForm();
  var _addExerciseForm = require_addExerciseForm();
  var _plannedDays = require_plannedDays();
  var _browserReads = require_browserReads();
  var _localDate = (init_localDate(), __toCommonJS(localDate_exports));
  var _convertWeight = (init_convertWeight(), __toCommonJS(convertWeight_exports));
  var _defaultUnit = (init_defaultUnit(), __toCommonJS(defaultUnit_exports));
  var _formatSeconds = (init_formatSeconds(), __toCommonJS(formatSeconds_exports));
  var _workoutWeight = (init_workoutWeight(), __toCommonJS(workoutWeight_exports));
  window.treeloom = treeloom;
  var {
    option,
    select,
    text,
    main,
    header,
    heading
  } = treeloomComponents;
  var API_BASE = "http://localhost:3001";
  var picker;
  var lastSessionItem;
  var logForm;
  var addForm;
  var lastSessionId = null;
  var lastSession = null;
  var unitPicker;
  var plannedSection;
  var planned = [];
  var UNIT_KEY = "workoutPlanner.unit";
  var readPreferredUnit = () => {
    try {
      const stored = window.localStorage.getItem(UNIT_KEY);
      if (_convertWeight.WEIGHT_UNITS.includes(stored)) return stored;
    } catch (error) {
    }
    return (0, _defaultUnit.defaultUnit)(navigator.language);
  };
  var preferredUnit = readPreferredUnit();
  var savePreferredUnit = (unit) => {
    preferredUnit = unit;
    try {
      window.localStorage.setItem(UNIT_KEY, unit);
    } catch (error) {
    }
  };
  var fillFormFrom = (session) => {
    const weight = session ? (0, _workoutWeight.workoutWeight)(session) : null;
    logForm.weightInput.element.value = weight ? String(weight.amount) : "";
    logForm.unitSelect.element.value = weight ? weight.unit : preferredUnit;
    logForm.secondsInput.element.value = session && session.seconds ? (0, _formatSeconds.formatSeconds)(session.seconds) : "";
    logForm.setsInput.element.value = session ? session.sets : "";
    logForm.repsInput.element.value = session ? session.reps : "";
    logForm.noteInput.element.value = session ? session.note || "" : "";
  };
  var updateLastSession = (session) => {
    lastSessionId = session ? session._id : null;
    lastSession = session;
    fillFormFrom(session);
    showLastSession();
  };
  var showLastSession = () => {
    lastSessionItem.children = [text((0, _lastSessionDisplay.formatLastSession)(lastSession, preferredUnit))];
    treeloom.updateChildNodes(lastSessionItem);
  };
  var showPlannedDays = () => {
    plannedSection.children = (0, _plannedDays.plannedDays)(planned, preferredUnit).children;
    treeloom.updateChildNodes(plannedSection);
  };
  var loadPlannedDays = () => (0, _browserReads.getPlannedDays)((0, _localDate.localDate)()).then((days) => {
    planned = days;
    showPlannedDays();
  }).catch((error) => console.error("Could not read the saved plan from database/", error));
  var onExerciseChange = (exerciseId) => {
    if (!exerciseId) {
      updateLastSession(null);
      return;
    }
    (0, _browserReads.getLastSession)(exerciseId).then(updateLastSession);
  };
  var onLogWorkout = ({
    weight,
    unit,
    seconds,
    sets,
    reps,
    note,
    date
  }) => {
    const exerciseId = picker.exerciseSelect.element.value;
    if (!exerciseId) {
      return;
    }
    fetch(`${API_BASE}/api/workouts`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        exerciseId,
        weight,
        unit,
        seconds,
        sets: sets || 0,
        reps: reps || 0,
        note,
        date
      })
    }).then((response) => response.json()).then(() => onExerciseChange(exerciseId));
  };
  var onUpdateWorkout = ({
    weight,
    unit,
    seconds,
    sets,
    reps,
    note
  }) => {
    if (!lastSessionId) {
      return;
    }
    const exerciseId = picker.exerciseSelect.element.value;
    fetch(`${API_BASE}/api/workouts/${lastSessionId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        weight,
        unit,
        seconds,
        sets: sets || 0,
        reps: reps || 0,
        note
      })
    }).then((response) => response.json()).then(() => onExerciseChange(exerciseId));
  };
  var onAddExercise = ({
    name,
    description,
    primaryMuscleIds,
    secondaryMuscleIds
  }) => {
    if (!name) {
      return;
    }
    const muscleAssignments = [...primaryMuscleIds.map((muscleId) => ({
      muscleId,
      rank: 100
    })), ...secondaryMuscleIds.map((muscleId) => ({
      muscleId,
      rank: 50
    }))];
    fetch(`${API_BASE}/api/exercises`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        name,
        description,
        muscleAssignments
      })
    }).then((response) => response.json()).then(() => {
      addForm.nameInput.element.value = "";
      addForm.descriptionInput.element.value = "";
      Array.from(addForm.primaryMusclesSelect.element.options).forEach((opt) => {
        opt.selected = false;
      });
      Array.from(addForm.secondaryMusclesSelect.element.options).forEach((opt) => {
        opt.selected = false;
      });
      onMuscleChange(picker.muscleSelect.element.value);
    });
  };
  var onMuscleChange = (muscleId) => {
    (0, _browserReads.getExercisesForMuscle)(muscleId).then((exercises) => {
      picker.exerciseSelect.children = exercises.length ? exercises.map((exercise) => option(String(exercise._id), exercise.name)) : [option("", "No exercises for this muscle yet")];
      picker.exerciseSelect.element.disabled = exercises.length === 0;
      treeloom.updateChildNodes(picker.exerciseSelect);
      if (!exercises.length) {
        updateLastSession(null);
        return;
      }
      const firstExerciseId = String(exercises[0]._id);
      picker.exerciseSelect.element.value = firstExerciseId;
      onExerciseChange(firstExerciseId);
    });
  };
  var renderPage = (priorityRows) => {
    unitPicker = select([option("kg", "Weights in kg"), option("lbs", "Weights in lbs")], "unit-picker", {
      "aria-label": "Show weights in"
    });
    const mainHeader = header([heading(1, [text("Workout Planner")]), unitPicker]);
    const priorityTable = (0, _musclePriorityList.musclePriorityList)(priorityRows);
    picker = (0, _exercisePicker.exercisePicker)(priorityRows);
    lastSessionItem = (0, _lastSessionDisplay.lastSessionDisplay)(null, preferredUnit);
    plannedSection = (0, _plannedDays.plannedDays)([], preferredUnit);
    logForm = (0, _logWorkoutForm.logWorkoutForm)();
    addForm = (0, _addExerciseForm.addExerciseForm)(priorityRows);
    const documentItem = treeloom.documentItem;
    treeloom.updateDomItems(documentItem);
    documentItem.head.children.push(priorityTable.style);
    documentItem.body.children.unshift(mainHeader);
    const mainContent = main([plannedSection, priorityTable.table, picker.container, lastSessionItem, logForm.container, addForm.container]);
    documentItem.body.children.push(mainContent);
    treeloom.updateChildNodes(documentItem.head);
    treeloom.updateElements(priorityTable.style);
    treeloom.updateChildNodes(documentItem.body);
    treeloom.updateElements(mainHeader);
    treeloom.updateElements(mainContent);
    treeloom.setParentItemReferences(documentItem);
    (0, _exercisePicker.wireExercisePickerEvents)(picker, onMuscleChange, onExerciseChange);
    (0, _logWorkoutForm.wireLogWorkoutFormEvents)(logForm, onLogWorkout, onUpdateWorkout);
    (0, _addExerciseForm.wireAddExerciseFormEvents)(addForm, onAddExercise);
    unitPicker.element.value = preferredUnit;
    treeloom.fullAddEventListener("change", () => {
      savePreferredUnit(unitPicker.element.value);
      showLastSession();
      showPlannedDays();
    }, "onUnitChange", null, null, unitPicker);
    if (priorityRows.length) {
      onMuscleChange(String(priorityRows[0].muscleId));
    }
    loadPlannedDays();
  };
  (0, _browserReads.getMusclePriority)().then(renderPage).catch((error) => {
    console.error("Could not read the muscle priority from database/", error);
    renderPage([]);
  });
})();
if (typeof module === 'object' && module && module.exports) { module.exports = workoutPlanner }
