/* built from server/tv-src/tv.js — edit that file, then: npm run build:tv */
(() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __defProps = Object.defineProperties;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getOwnPropSymbols = Object.getOwnPropertySymbols;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __propIsEnum = Object.prototype.propertyIsEnumerable;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __spreadValues = (a, b) => {
    for (var prop in b || (b = {}))
      if (__hasOwnProp.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    if (__getOwnPropSymbols)
      for (var prop of __getOwnPropSymbols(b)) {
        if (__propIsEnum.call(b, prop))
          __defNormalProp(a, prop, b[prop]);
      }
    return a;
  };
  var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));
  var __commonJS = (cb, mod) => function __require() {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));
  var __async = (__this, __arguments, generator) => {
    return new Promise((resolve, reject) => {
      var fulfilled = (value) => {
        try {
          step(generator.next(value));
        } catch (e) {
          reject(e);
        }
      };
      var rejected = (value) => {
        try {
          step(generator.throw(value));
        } catch (e) {
          reject(e);
        }
      };
      var step = (x) => x.done ? resolve(x.value) : Promise.resolve(x.value).then(fulfilled, rejected);
      step((generator = generator.apply(__this, __arguments)).next());
    });
  };

  // node_modules/qrcode-generator/qrcode.js
  var require_qrcode = __commonJS({
    "node_modules/qrcode-generator/qrcode.js"(exports, module) {
      var qrcode2 = function() {
        var qrcode3 = function(typeNumber, errorCorrectionLevel) {
          var PAD0 = 236;
          var PAD1 = 17;
          var _typeNumber = typeNumber;
          var _errorCorrectionLevel = QRErrorCorrectionLevel[errorCorrectionLevel];
          var _modules = null;
          var _moduleCount = 0;
          var _dataCache = null;
          var _dataList = [];
          var _this = {};
          var makeImpl = function(test, maskPattern) {
            _moduleCount = _typeNumber * 4 + 17;
            _modules = function(moduleCount) {
              var modules = new Array(moduleCount);
              for (var row = 0; row < moduleCount; row += 1) {
                modules[row] = new Array(moduleCount);
                for (var col = 0; col < moduleCount; col += 1) {
                  modules[row][col] = null;
                }
              }
              return modules;
            }(_moduleCount);
            setupPositionProbePattern(0, 0);
            setupPositionProbePattern(_moduleCount - 7, 0);
            setupPositionProbePattern(0, _moduleCount - 7);
            setupPositionAdjustPattern();
            setupTimingPattern();
            setupTypeInfo(test, maskPattern);
            if (_typeNumber >= 7) {
              setupTypeNumber(test);
            }
            if (_dataCache == null) {
              _dataCache = createData(_typeNumber, _errorCorrectionLevel, _dataList);
            }
            mapData(_dataCache, maskPattern);
          };
          var setupPositionProbePattern = function(row, col) {
            for (var r = -1; r <= 7; r += 1) {
              if (row + r <= -1 || _moduleCount <= row + r) continue;
              for (var c = -1; c <= 7; c += 1) {
                if (col + c <= -1 || _moduleCount <= col + c) continue;
                if (0 <= r && r <= 6 && (c == 0 || c == 6) || 0 <= c && c <= 6 && (r == 0 || r == 6) || 2 <= r && r <= 4 && 2 <= c && c <= 4) {
                  _modules[row + r][col + c] = true;
                } else {
                  _modules[row + r][col + c] = false;
                }
              }
            }
          };
          var getBestMaskPattern = function() {
            var minLostPoint = 0;
            var pattern = 0;
            for (var i = 0; i < 8; i += 1) {
              makeImpl(true, i);
              var lostPoint = QRUtil.getLostPoint(_this);
              if (i == 0 || minLostPoint > lostPoint) {
                minLostPoint = lostPoint;
                pattern = i;
              }
            }
            return pattern;
          };
          var setupTimingPattern = function() {
            for (var r = 8; r < _moduleCount - 8; r += 1) {
              if (_modules[r][6] != null) {
                continue;
              }
              _modules[r][6] = r % 2 == 0;
            }
            for (var c = 8; c < _moduleCount - 8; c += 1) {
              if (_modules[6][c] != null) {
                continue;
              }
              _modules[6][c] = c % 2 == 0;
            }
          };
          var setupPositionAdjustPattern = function() {
            var pos = QRUtil.getPatternPosition(_typeNumber);
            for (var i = 0; i < pos.length; i += 1) {
              for (var j = 0; j < pos.length; j += 1) {
                var row = pos[i];
                var col = pos[j];
                if (_modules[row][col] != null) {
                  continue;
                }
                for (var r = -2; r <= 2; r += 1) {
                  for (var c = -2; c <= 2; c += 1) {
                    if (r == -2 || r == 2 || c == -2 || c == 2 || r == 0 && c == 0) {
                      _modules[row + r][col + c] = true;
                    } else {
                      _modules[row + r][col + c] = false;
                    }
                  }
                }
              }
            }
          };
          var setupTypeNumber = function(test) {
            var bits = QRUtil.getBCHTypeNumber(_typeNumber);
            for (var i = 0; i < 18; i += 1) {
              var mod = !test && (bits >> i & 1) == 1;
              _modules[Math.floor(i / 3)][i % 3 + _moduleCount - 8 - 3] = mod;
            }
            for (var i = 0; i < 18; i += 1) {
              var mod = !test && (bits >> i & 1) == 1;
              _modules[i % 3 + _moduleCount - 8 - 3][Math.floor(i / 3)] = mod;
            }
          };
          var setupTypeInfo = function(test, maskPattern) {
            var data = _errorCorrectionLevel << 3 | maskPattern;
            var bits = QRUtil.getBCHTypeInfo(data);
            for (var i = 0; i < 15; i += 1) {
              var mod = !test && (bits >> i & 1) == 1;
              if (i < 6) {
                _modules[i][8] = mod;
              } else if (i < 8) {
                _modules[i + 1][8] = mod;
              } else {
                _modules[_moduleCount - 15 + i][8] = mod;
              }
            }
            for (var i = 0; i < 15; i += 1) {
              var mod = !test && (bits >> i & 1) == 1;
              if (i < 8) {
                _modules[8][_moduleCount - i - 1] = mod;
              } else if (i < 9) {
                _modules[8][15 - i - 1 + 1] = mod;
              } else {
                _modules[8][15 - i - 1] = mod;
              }
            }
            _modules[_moduleCount - 8][8] = !test;
          };
          var mapData = function(data, maskPattern) {
            var inc = -1;
            var row = _moduleCount - 1;
            var bitIndex = 7;
            var byteIndex = 0;
            var maskFunc = QRUtil.getMaskFunction(maskPattern);
            for (var col = _moduleCount - 1; col > 0; col -= 2) {
              if (col == 6) col -= 1;
              while (true) {
                for (var c = 0; c < 2; c += 1) {
                  if (_modules[row][col - c] == null) {
                    var dark = false;
                    if (byteIndex < data.length) {
                      dark = (data[byteIndex] >>> bitIndex & 1) == 1;
                    }
                    var mask = maskFunc(row, col - c);
                    if (mask) {
                      dark = !dark;
                    }
                    _modules[row][col - c] = dark;
                    bitIndex -= 1;
                    if (bitIndex == -1) {
                      byteIndex += 1;
                      bitIndex = 7;
                    }
                  }
                }
                row += inc;
                if (row < 0 || _moduleCount <= row) {
                  row -= inc;
                  inc = -inc;
                  break;
                }
              }
            }
          };
          var createBytes = function(buffer, rsBlocks) {
            var offset = 0;
            var maxDcCount = 0;
            var maxEcCount = 0;
            var dcdata = new Array(rsBlocks.length);
            var ecdata = new Array(rsBlocks.length);
            for (var r = 0; r < rsBlocks.length; r += 1) {
              var dcCount = rsBlocks[r].dataCount;
              var ecCount = rsBlocks[r].totalCount - dcCount;
              maxDcCount = Math.max(maxDcCount, dcCount);
              maxEcCount = Math.max(maxEcCount, ecCount);
              dcdata[r] = new Array(dcCount);
              for (var i = 0; i < dcdata[r].length; i += 1) {
                dcdata[r][i] = 255 & buffer.getBuffer()[i + offset];
              }
              offset += dcCount;
              var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
              var rawPoly = qrPolynomial(dcdata[r], rsPoly.getLength() - 1);
              var modPoly = rawPoly.mod(rsPoly);
              ecdata[r] = new Array(rsPoly.getLength() - 1);
              for (var i = 0; i < ecdata[r].length; i += 1) {
                var modIndex = i + modPoly.getLength() - ecdata[r].length;
                ecdata[r][i] = modIndex >= 0 ? modPoly.getAt(modIndex) : 0;
              }
            }
            var totalCodeCount = 0;
            for (var i = 0; i < rsBlocks.length; i += 1) {
              totalCodeCount += rsBlocks[i].totalCount;
            }
            var data = new Array(totalCodeCount);
            var index = 0;
            for (var i = 0; i < maxDcCount; i += 1) {
              for (var r = 0; r < rsBlocks.length; r += 1) {
                if (i < dcdata[r].length) {
                  data[index] = dcdata[r][i];
                  index += 1;
                }
              }
            }
            for (var i = 0; i < maxEcCount; i += 1) {
              for (var r = 0; r < rsBlocks.length; r += 1) {
                if (i < ecdata[r].length) {
                  data[index] = ecdata[r][i];
                  index += 1;
                }
              }
            }
            return data;
          };
          var createData = function(typeNumber2, errorCorrectionLevel2, dataList) {
            var rsBlocks = QRRSBlock.getRSBlocks(typeNumber2, errorCorrectionLevel2);
            var buffer = qrBitBuffer();
            for (var i = 0; i < dataList.length; i += 1) {
              var data = dataList[i];
              buffer.put(data.getMode(), 4);
              buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber2));
              data.write(buffer);
            }
            var totalDataCount = 0;
            for (var i = 0; i < rsBlocks.length; i += 1) {
              totalDataCount += rsBlocks[i].dataCount;
            }
            if (buffer.getLengthInBits() > totalDataCount * 8) {
              throw "code length overflow. (" + buffer.getLengthInBits() + ">" + totalDataCount * 8 + ")";
            }
            if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
              buffer.put(0, 4);
            }
            while (buffer.getLengthInBits() % 8 != 0) {
              buffer.putBit(false);
            }
            while (true) {
              if (buffer.getLengthInBits() >= totalDataCount * 8) {
                break;
              }
              buffer.put(PAD0, 8);
              if (buffer.getLengthInBits() >= totalDataCount * 8) {
                break;
              }
              buffer.put(PAD1, 8);
            }
            return createBytes(buffer, rsBlocks);
          };
          _this.addData = function(data, mode) {
            mode = mode || "Byte";
            var newData = null;
            switch (mode) {
              case "Numeric":
                newData = qrNumber(data);
                break;
              case "Alphanumeric":
                newData = qrAlphaNum(data);
                break;
              case "Byte":
                newData = qr8BitByte(data);
                break;
              case "Kanji":
                newData = qrKanji(data);
                break;
              default:
                throw "mode:" + mode;
            }
            _dataList.push(newData);
            _dataCache = null;
          };
          _this.isDark = function(row, col) {
            if (row < 0 || _moduleCount <= row || col < 0 || _moduleCount <= col) {
              throw row + "," + col;
            }
            return _modules[row][col];
          };
          _this.getModuleCount = function() {
            return _moduleCount;
          };
          _this.make = function() {
            if (_typeNumber < 1) {
              var typeNumber2 = 1;
              for (; typeNumber2 < 40; typeNumber2++) {
                var rsBlocks = QRRSBlock.getRSBlocks(typeNumber2, _errorCorrectionLevel);
                var buffer = qrBitBuffer();
                for (var i = 0; i < _dataList.length; i++) {
                  var data = _dataList[i];
                  buffer.put(data.getMode(), 4);
                  buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber2));
                  data.write(buffer);
                }
                var totalDataCount = 0;
                for (var i = 0; i < rsBlocks.length; i++) {
                  totalDataCount += rsBlocks[i].dataCount;
                }
                if (buffer.getLengthInBits() <= totalDataCount * 8) {
                  break;
                }
              }
              _typeNumber = typeNumber2;
            }
            makeImpl(false, getBestMaskPattern());
          };
          _this.createTableTag = function(cellSize, margin) {
            cellSize = cellSize || 2;
            margin = typeof margin == "undefined" ? cellSize * 4 : margin;
            var qrHtml = "";
            qrHtml += '<table style="';
            qrHtml += " border-width: 0px; border-style: none;";
            qrHtml += " border-collapse: collapse;";
            qrHtml += " padding: 0px; margin: " + margin + "px;";
            qrHtml += '">';
            qrHtml += "<tbody>";
            for (var r = 0; r < _this.getModuleCount(); r += 1) {
              qrHtml += "<tr>";
              for (var c = 0; c < _this.getModuleCount(); c += 1) {
                qrHtml += '<td style="';
                qrHtml += " border-width: 0px; border-style: none;";
                qrHtml += " border-collapse: collapse;";
                qrHtml += " padding: 0px; margin: 0px;";
                qrHtml += " width: " + cellSize + "px;";
                qrHtml += " height: " + cellSize + "px;";
                qrHtml += " background-color: ";
                qrHtml += _this.isDark(r, c) ? "#000000" : "#ffffff";
                qrHtml += ";";
                qrHtml += '"/>';
              }
              qrHtml += "</tr>";
            }
            qrHtml += "</tbody>";
            qrHtml += "</table>";
            return qrHtml;
          };
          _this.createSvgTag = function(cellSize, margin, alt, title) {
            var opts = {};
            if (typeof arguments[0] == "object") {
              opts = arguments[0];
              cellSize = opts.cellSize;
              margin = opts.margin;
              alt = opts.alt;
              title = opts.title;
            }
            cellSize = cellSize || 2;
            margin = typeof margin == "undefined" ? cellSize * 4 : margin;
            alt = typeof alt === "string" ? { text: alt } : alt || {};
            alt.text = alt.text || null;
            alt.id = alt.text ? alt.id || "qrcode-description" : null;
            title = typeof title === "string" ? { text: title } : title || {};
            title.text = title.text || null;
            title.id = title.text ? title.id || "qrcode-title" : null;
            var size = _this.getModuleCount() * cellSize + margin * 2;
            var c, mc, r, mr, qrSvg = "", rect;
            rect = "l" + cellSize + ",0 0," + cellSize + " -" + cellSize + ",0 0,-" + cellSize + "z ";
            qrSvg += '<svg version="1.1" xmlns="http://www.w3.org/2000/svg"';
            qrSvg += !opts.scalable ? ' width="' + size + 'px" height="' + size + 'px"' : "";
            qrSvg += ' viewBox="0 0 ' + size + " " + size + '" ';
            qrSvg += ' preserveAspectRatio="xMinYMin meet"';
            qrSvg += title.text || alt.text ? ' role="img" aria-labelledby="' + escapeXml([title.id, alt.id].join(" ").trim()) + '"' : "";
            qrSvg += ">";
            qrSvg += title.text ? '<title id="' + escapeXml(title.id) + '">' + escapeXml(title.text) + "</title>" : "";
            qrSvg += alt.text ? '<description id="' + escapeXml(alt.id) + '">' + escapeXml(alt.text) + "</description>" : "";
            qrSvg += '<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>';
            qrSvg += '<path d="';
            for (r = 0; r < _this.getModuleCount(); r += 1) {
              mr = r * cellSize + margin;
              for (c = 0; c < _this.getModuleCount(); c += 1) {
                if (_this.isDark(r, c)) {
                  mc = c * cellSize + margin;
                  qrSvg += "M" + mc + "," + mr + rect;
                }
              }
            }
            qrSvg += '" stroke="transparent" fill="black"/>';
            qrSvg += "</svg>";
            return qrSvg;
          };
          _this.createDataURL = function(cellSize, margin) {
            cellSize = cellSize || 2;
            margin = typeof margin == "undefined" ? cellSize * 4 : margin;
            var size = _this.getModuleCount() * cellSize + margin * 2;
            var min = margin;
            var max = size - margin;
            return createDataURL(size, size, function(x, y) {
              if (min <= x && x < max && min <= y && y < max) {
                var c = Math.floor((x - min) / cellSize);
                var r = Math.floor((y - min) / cellSize);
                return _this.isDark(r, c) ? 0 : 1;
              } else {
                return 1;
              }
            });
          };
          _this.createImgTag = function(cellSize, margin, alt) {
            cellSize = cellSize || 2;
            margin = typeof margin == "undefined" ? cellSize * 4 : margin;
            var size = _this.getModuleCount() * cellSize + margin * 2;
            var img = "";
            img += "<img";
            img += ' src="';
            img += _this.createDataURL(cellSize, margin);
            img += '"';
            img += ' width="';
            img += size;
            img += '"';
            img += ' height="';
            img += size;
            img += '"';
            if (alt) {
              img += ' alt="';
              img += escapeXml(alt);
              img += '"';
            }
            img += "/>";
            return img;
          };
          var escapeXml = function(s) {
            var escaped = "";
            for (var i = 0; i < s.length; i += 1) {
              var c = s.charAt(i);
              switch (c) {
                case "<":
                  escaped += "&lt;";
                  break;
                case ">":
                  escaped += "&gt;";
                  break;
                case "&":
                  escaped += "&amp;";
                  break;
                case '"':
                  escaped += "&quot;";
                  break;
                default:
                  escaped += c;
                  break;
              }
            }
            return escaped;
          };
          var _createHalfASCII = function(margin) {
            var cellSize = 1;
            margin = typeof margin == "undefined" ? cellSize * 2 : margin;
            var size = _this.getModuleCount() * cellSize + margin * 2;
            var min = margin;
            var max = size - margin;
            var y, x, r1, r2, p;
            var blocks = {
              "\u2588\u2588": "\u2588",
              "\u2588 ": "\u2580",
              " \u2588": "\u2584",
              "  ": " "
            };
            var blocksLastLineNoMargin = {
              "\u2588\u2588": "\u2580",
              "\u2588 ": "\u2580",
              " \u2588": " ",
              "  ": " "
            };
            var ascii = "";
            for (y = 0; y < size; y += 2) {
              r1 = Math.floor((y - min) / cellSize);
              r2 = Math.floor((y + 1 - min) / cellSize);
              for (x = 0; x < size; x += 1) {
                p = "\u2588";
                if (min <= x && x < max && min <= y && y < max && _this.isDark(r1, Math.floor((x - min) / cellSize))) {
                  p = " ";
                }
                if (min <= x && x < max && min <= y + 1 && y + 1 < max && _this.isDark(r2, Math.floor((x - min) / cellSize))) {
                  p += " ";
                } else {
                  p += "\u2588";
                }
                ascii += margin < 1 && y + 1 >= max ? blocksLastLineNoMargin[p] : blocks[p];
              }
              ascii += "\n";
            }
            if (size % 2 && margin > 0) {
              return ascii.substring(0, ascii.length - size - 1) + Array(size + 1).join("\u2580");
            }
            return ascii.substring(0, ascii.length - 1);
          };
          _this.createASCII = function(cellSize, margin) {
            cellSize = cellSize || 1;
            if (cellSize < 2) {
              return _createHalfASCII(margin);
            }
            cellSize -= 1;
            margin = typeof margin == "undefined" ? cellSize * 2 : margin;
            var size = _this.getModuleCount() * cellSize + margin * 2;
            var min = margin;
            var max = size - margin;
            var y, x, r, p;
            var white = Array(cellSize + 1).join("\u2588\u2588");
            var black = Array(cellSize + 1).join("  ");
            var ascii = "";
            var line = "";
            for (y = 0; y < size; y += 1) {
              r = Math.floor((y - min) / cellSize);
              line = "";
              for (x = 0; x < size; x += 1) {
                p = 1;
                if (min <= x && x < max && min <= y && y < max && _this.isDark(r, Math.floor((x - min) / cellSize))) {
                  p = 0;
                }
                line += p ? white : black;
              }
              for (r = 0; r < cellSize; r += 1) {
                ascii += line + "\n";
              }
            }
            return ascii.substring(0, ascii.length - 1);
          };
          _this.renderTo2dContext = function(context, cellSize) {
            cellSize = cellSize || 2;
            var length = _this.getModuleCount();
            for (var row = 0; row < length; row++) {
              for (var col = 0; col < length; col++) {
                context.fillStyle = _this.isDark(row, col) ? "black" : "white";
                context.fillRect(row * cellSize, col * cellSize, cellSize, cellSize);
              }
            }
          };
          return _this;
        };
        qrcode3.stringToBytesFuncs = {
          "default": function(s) {
            var bytes = [];
            for (var i = 0; i < s.length; i += 1) {
              var c = s.charCodeAt(i);
              bytes.push(c & 255);
            }
            return bytes;
          }
        };
        qrcode3.stringToBytes = qrcode3.stringToBytesFuncs["default"];
        qrcode3.createStringToBytes = function(unicodeData, numChars) {
          var unicodeMap = function() {
            var bin = base64DecodeInputStream(unicodeData);
            var read = function() {
              var b = bin.read();
              if (b == -1) throw "eof";
              return b;
            };
            var count = 0;
            var unicodeMap2 = {};
            while (true) {
              var b0 = bin.read();
              if (b0 == -1) break;
              var b1 = read();
              var b2 = read();
              var b3 = read();
              var k = String.fromCharCode(b0 << 8 | b1);
              var v = b2 << 8 | b3;
              unicodeMap2[k] = v;
              count += 1;
            }
            if (count != numChars) {
              throw count + " != " + numChars;
            }
            return unicodeMap2;
          }();
          var unknownChar = "?".charCodeAt(0);
          return function(s) {
            var bytes = [];
            for (var i = 0; i < s.length; i += 1) {
              var c = s.charCodeAt(i);
              if (c < 128) {
                bytes.push(c);
              } else {
                var b = unicodeMap[s.charAt(i)];
                if (typeof b == "number") {
                  if ((b & 255) == b) {
                    bytes.push(b);
                  } else {
                    bytes.push(b >>> 8);
                    bytes.push(b & 255);
                  }
                } else {
                  bytes.push(unknownChar);
                }
              }
            }
            return bytes;
          };
        };
        var QRMode = {
          MODE_NUMBER: 1 << 0,
          MODE_ALPHA_NUM: 1 << 1,
          MODE_8BIT_BYTE: 1 << 2,
          MODE_KANJI: 1 << 3
        };
        var QRErrorCorrectionLevel = {
          L: 1,
          M: 0,
          Q: 3,
          H: 2
        };
        var QRMaskPattern = {
          PATTERN000: 0,
          PATTERN001: 1,
          PATTERN010: 2,
          PATTERN011: 3,
          PATTERN100: 4,
          PATTERN101: 5,
          PATTERN110: 6,
          PATTERN111: 7
        };
        var QRUtil = function() {
          var PATTERN_POSITION_TABLE = [
            [],
            [6, 18],
            [6, 22],
            [6, 26],
            [6, 30],
            [6, 34],
            [6, 22, 38],
            [6, 24, 42],
            [6, 26, 46],
            [6, 28, 50],
            [6, 30, 54],
            [6, 32, 58],
            [6, 34, 62],
            [6, 26, 46, 66],
            [6, 26, 48, 70],
            [6, 26, 50, 74],
            [6, 30, 54, 78],
            [6, 30, 56, 82],
            [6, 30, 58, 86],
            [6, 34, 62, 90],
            [6, 28, 50, 72, 94],
            [6, 26, 50, 74, 98],
            [6, 30, 54, 78, 102],
            [6, 28, 54, 80, 106],
            [6, 32, 58, 84, 110],
            [6, 30, 58, 86, 114],
            [6, 34, 62, 90, 118],
            [6, 26, 50, 74, 98, 122],
            [6, 30, 54, 78, 102, 126],
            [6, 26, 52, 78, 104, 130],
            [6, 30, 56, 82, 108, 134],
            [6, 34, 60, 86, 112, 138],
            [6, 30, 58, 86, 114, 142],
            [6, 34, 62, 90, 118, 146],
            [6, 30, 54, 78, 102, 126, 150],
            [6, 24, 50, 76, 102, 128, 154],
            [6, 28, 54, 80, 106, 132, 158],
            [6, 32, 58, 84, 110, 136, 162],
            [6, 26, 54, 82, 110, 138, 166],
            [6, 30, 58, 86, 114, 142, 170]
          ];
          var G15 = 1 << 10 | 1 << 8 | 1 << 5 | 1 << 4 | 1 << 2 | 1 << 1 | 1 << 0;
          var G18 = 1 << 12 | 1 << 11 | 1 << 10 | 1 << 9 | 1 << 8 | 1 << 5 | 1 << 2 | 1 << 0;
          var G15_MASK = 1 << 14 | 1 << 12 | 1 << 10 | 1 << 4 | 1 << 1;
          var _this = {};
          var getBCHDigit = function(data) {
            var digit = 0;
            while (data != 0) {
              digit += 1;
              data >>>= 1;
            }
            return digit;
          };
          _this.getBCHTypeInfo = function(data) {
            var d = data << 10;
            while (getBCHDigit(d) - getBCHDigit(G15) >= 0) {
              d ^= G15 << getBCHDigit(d) - getBCHDigit(G15);
            }
            return (data << 10 | d) ^ G15_MASK;
          };
          _this.getBCHTypeNumber = function(data) {
            var d = data << 12;
            while (getBCHDigit(d) - getBCHDigit(G18) >= 0) {
              d ^= G18 << getBCHDigit(d) - getBCHDigit(G18);
            }
            return data << 12 | d;
          };
          _this.getPatternPosition = function(typeNumber) {
            return PATTERN_POSITION_TABLE[typeNumber - 1];
          };
          _this.getMaskFunction = function(maskPattern) {
            switch (maskPattern) {
              case QRMaskPattern.PATTERN000:
                return function(i, j) {
                  return (i + j) % 2 == 0;
                };
              case QRMaskPattern.PATTERN001:
                return function(i, j) {
                  return i % 2 == 0;
                };
              case QRMaskPattern.PATTERN010:
                return function(i, j) {
                  return j % 3 == 0;
                };
              case QRMaskPattern.PATTERN011:
                return function(i, j) {
                  return (i + j) % 3 == 0;
                };
              case QRMaskPattern.PATTERN100:
                return function(i, j) {
                  return (Math.floor(i / 2) + Math.floor(j / 3)) % 2 == 0;
                };
              case QRMaskPattern.PATTERN101:
                return function(i, j) {
                  return i * j % 2 + i * j % 3 == 0;
                };
              case QRMaskPattern.PATTERN110:
                return function(i, j) {
                  return (i * j % 2 + i * j % 3) % 2 == 0;
                };
              case QRMaskPattern.PATTERN111:
                return function(i, j) {
                  return (i * j % 3 + (i + j) % 2) % 2 == 0;
                };
              default:
                throw "bad maskPattern:" + maskPattern;
            }
          };
          _this.getErrorCorrectPolynomial = function(errorCorrectLength) {
            var a = qrPolynomial([1], 0);
            for (var i = 0; i < errorCorrectLength; i += 1) {
              a = a.multiply(qrPolynomial([1, QRMath.gexp(i)], 0));
            }
            return a;
          };
          _this.getLengthInBits = function(mode, type) {
            if (1 <= type && type < 10) {
              switch (mode) {
                case QRMode.MODE_NUMBER:
                  return 10;
                case QRMode.MODE_ALPHA_NUM:
                  return 9;
                case QRMode.MODE_8BIT_BYTE:
                  return 8;
                case QRMode.MODE_KANJI:
                  return 8;
                default:
                  throw "mode:" + mode;
              }
            } else if (type < 27) {
              switch (mode) {
                case QRMode.MODE_NUMBER:
                  return 12;
                case QRMode.MODE_ALPHA_NUM:
                  return 11;
                case QRMode.MODE_8BIT_BYTE:
                  return 16;
                case QRMode.MODE_KANJI:
                  return 10;
                default:
                  throw "mode:" + mode;
              }
            } else if (type < 41) {
              switch (mode) {
                case QRMode.MODE_NUMBER:
                  return 14;
                case QRMode.MODE_ALPHA_NUM:
                  return 13;
                case QRMode.MODE_8BIT_BYTE:
                  return 16;
                case QRMode.MODE_KANJI:
                  return 12;
                default:
                  throw "mode:" + mode;
              }
            } else {
              throw "type:" + type;
            }
          };
          _this.getLostPoint = function(qrcode4) {
            var moduleCount = qrcode4.getModuleCount();
            var lostPoint = 0;
            for (var row = 0; row < moduleCount; row += 1) {
              for (var col = 0; col < moduleCount; col += 1) {
                var sameCount = 0;
                var dark = qrcode4.isDark(row, col);
                for (var r = -1; r <= 1; r += 1) {
                  if (row + r < 0 || moduleCount <= row + r) {
                    continue;
                  }
                  for (var c = -1; c <= 1; c += 1) {
                    if (col + c < 0 || moduleCount <= col + c) {
                      continue;
                    }
                    if (r == 0 && c == 0) {
                      continue;
                    }
                    if (dark == qrcode4.isDark(row + r, col + c)) {
                      sameCount += 1;
                    }
                  }
                }
                if (sameCount > 5) {
                  lostPoint += 3 + sameCount - 5;
                }
              }
            }
            ;
            for (var row = 0; row < moduleCount - 1; row += 1) {
              for (var col = 0; col < moduleCount - 1; col += 1) {
                var count = 0;
                if (qrcode4.isDark(row, col)) count += 1;
                if (qrcode4.isDark(row + 1, col)) count += 1;
                if (qrcode4.isDark(row, col + 1)) count += 1;
                if (qrcode4.isDark(row + 1, col + 1)) count += 1;
                if (count == 0 || count == 4) {
                  lostPoint += 3;
                }
              }
            }
            for (var row = 0; row < moduleCount; row += 1) {
              for (var col = 0; col < moduleCount - 6; col += 1) {
                if (qrcode4.isDark(row, col) && !qrcode4.isDark(row, col + 1) && qrcode4.isDark(row, col + 2) && qrcode4.isDark(row, col + 3) && qrcode4.isDark(row, col + 4) && !qrcode4.isDark(row, col + 5) && qrcode4.isDark(row, col + 6)) {
                  lostPoint += 40;
                }
              }
            }
            for (var col = 0; col < moduleCount; col += 1) {
              for (var row = 0; row < moduleCount - 6; row += 1) {
                if (qrcode4.isDark(row, col) && !qrcode4.isDark(row + 1, col) && qrcode4.isDark(row + 2, col) && qrcode4.isDark(row + 3, col) && qrcode4.isDark(row + 4, col) && !qrcode4.isDark(row + 5, col) && qrcode4.isDark(row + 6, col)) {
                  lostPoint += 40;
                }
              }
            }
            var darkCount = 0;
            for (var col = 0; col < moduleCount; col += 1) {
              for (var row = 0; row < moduleCount; row += 1) {
                if (qrcode4.isDark(row, col)) {
                  darkCount += 1;
                }
              }
            }
            var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
            lostPoint += ratio * 10;
            return lostPoint;
          };
          return _this;
        }();
        var QRMath = function() {
          var EXP_TABLE = new Array(256);
          var LOG_TABLE = new Array(256);
          for (var i = 0; i < 8; i += 1) {
            EXP_TABLE[i] = 1 << i;
          }
          for (var i = 8; i < 256; i += 1) {
            EXP_TABLE[i] = EXP_TABLE[i - 4] ^ EXP_TABLE[i - 5] ^ EXP_TABLE[i - 6] ^ EXP_TABLE[i - 8];
          }
          for (var i = 0; i < 255; i += 1) {
            LOG_TABLE[EXP_TABLE[i]] = i;
          }
          var _this = {};
          _this.glog = function(n) {
            if (n < 1) {
              throw "glog(" + n + ")";
            }
            return LOG_TABLE[n];
          };
          _this.gexp = function(n) {
            while (n < 0) {
              n += 255;
            }
            while (n >= 256) {
              n -= 255;
            }
            return EXP_TABLE[n];
          };
          return _this;
        }();
        function qrPolynomial(num, shift) {
          if (typeof num.length == "undefined") {
            throw num.length + "/" + shift;
          }
          var _num = function() {
            var offset = 0;
            while (offset < num.length && num[offset] == 0) {
              offset += 1;
            }
            var _num2 = new Array(num.length - offset + shift);
            for (var i = 0; i < num.length - offset; i += 1) {
              _num2[i] = num[i + offset];
            }
            return _num2;
          }();
          var _this = {};
          _this.getAt = function(index) {
            return _num[index];
          };
          _this.getLength = function() {
            return _num.length;
          };
          _this.multiply = function(e) {
            var num2 = new Array(_this.getLength() + e.getLength() - 1);
            for (var i = 0; i < _this.getLength(); i += 1) {
              for (var j = 0; j < e.getLength(); j += 1) {
                num2[i + j] ^= QRMath.gexp(QRMath.glog(_this.getAt(i)) + QRMath.glog(e.getAt(j)));
              }
            }
            return qrPolynomial(num2, 0);
          };
          _this.mod = function(e) {
            if (_this.getLength() - e.getLength() < 0) {
              return _this;
            }
            var ratio = QRMath.glog(_this.getAt(0)) - QRMath.glog(e.getAt(0));
            var num2 = new Array(_this.getLength());
            for (var i = 0; i < _this.getLength(); i += 1) {
              num2[i] = _this.getAt(i);
            }
            for (var i = 0; i < e.getLength(); i += 1) {
              num2[i] ^= QRMath.gexp(QRMath.glog(e.getAt(i)) + ratio);
            }
            return qrPolynomial(num2, 0).mod(e);
          };
          return _this;
        }
        ;
        var QRRSBlock = function() {
          var RS_BLOCK_TABLE = [
            // L
            // M
            // Q
            // H
            // 1
            [1, 26, 19],
            [1, 26, 16],
            [1, 26, 13],
            [1, 26, 9],
            // 2
            [1, 44, 34],
            [1, 44, 28],
            [1, 44, 22],
            [1, 44, 16],
            // 3
            [1, 70, 55],
            [1, 70, 44],
            [2, 35, 17],
            [2, 35, 13],
            // 4
            [1, 100, 80],
            [2, 50, 32],
            [2, 50, 24],
            [4, 25, 9],
            // 5
            [1, 134, 108],
            [2, 67, 43],
            [2, 33, 15, 2, 34, 16],
            [2, 33, 11, 2, 34, 12],
            // 6
            [2, 86, 68],
            [4, 43, 27],
            [4, 43, 19],
            [4, 43, 15],
            // 7
            [2, 98, 78],
            [4, 49, 31],
            [2, 32, 14, 4, 33, 15],
            [4, 39, 13, 1, 40, 14],
            // 8
            [2, 121, 97],
            [2, 60, 38, 2, 61, 39],
            [4, 40, 18, 2, 41, 19],
            [4, 40, 14, 2, 41, 15],
            // 9
            [2, 146, 116],
            [3, 58, 36, 2, 59, 37],
            [4, 36, 16, 4, 37, 17],
            [4, 36, 12, 4, 37, 13],
            // 10
            [2, 86, 68, 2, 87, 69],
            [4, 69, 43, 1, 70, 44],
            [6, 43, 19, 2, 44, 20],
            [6, 43, 15, 2, 44, 16],
            // 11
            [4, 101, 81],
            [1, 80, 50, 4, 81, 51],
            [4, 50, 22, 4, 51, 23],
            [3, 36, 12, 8, 37, 13],
            // 12
            [2, 116, 92, 2, 117, 93],
            [6, 58, 36, 2, 59, 37],
            [4, 46, 20, 6, 47, 21],
            [7, 42, 14, 4, 43, 15],
            // 13
            [4, 133, 107],
            [8, 59, 37, 1, 60, 38],
            [8, 44, 20, 4, 45, 21],
            [12, 33, 11, 4, 34, 12],
            // 14
            [3, 145, 115, 1, 146, 116],
            [4, 64, 40, 5, 65, 41],
            [11, 36, 16, 5, 37, 17],
            [11, 36, 12, 5, 37, 13],
            // 15
            [5, 109, 87, 1, 110, 88],
            [5, 65, 41, 5, 66, 42],
            [5, 54, 24, 7, 55, 25],
            [11, 36, 12, 7, 37, 13],
            // 16
            [5, 122, 98, 1, 123, 99],
            [7, 73, 45, 3, 74, 46],
            [15, 43, 19, 2, 44, 20],
            [3, 45, 15, 13, 46, 16],
            // 17
            [1, 135, 107, 5, 136, 108],
            [10, 74, 46, 1, 75, 47],
            [1, 50, 22, 15, 51, 23],
            [2, 42, 14, 17, 43, 15],
            // 18
            [5, 150, 120, 1, 151, 121],
            [9, 69, 43, 4, 70, 44],
            [17, 50, 22, 1, 51, 23],
            [2, 42, 14, 19, 43, 15],
            // 19
            [3, 141, 113, 4, 142, 114],
            [3, 70, 44, 11, 71, 45],
            [17, 47, 21, 4, 48, 22],
            [9, 39, 13, 16, 40, 14],
            // 20
            [3, 135, 107, 5, 136, 108],
            [3, 67, 41, 13, 68, 42],
            [15, 54, 24, 5, 55, 25],
            [15, 43, 15, 10, 44, 16],
            // 21
            [4, 144, 116, 4, 145, 117],
            [17, 68, 42],
            [17, 50, 22, 6, 51, 23],
            [19, 46, 16, 6, 47, 17],
            // 22
            [2, 139, 111, 7, 140, 112],
            [17, 74, 46],
            [7, 54, 24, 16, 55, 25],
            [34, 37, 13],
            // 23
            [4, 151, 121, 5, 152, 122],
            [4, 75, 47, 14, 76, 48],
            [11, 54, 24, 14, 55, 25],
            [16, 45, 15, 14, 46, 16],
            // 24
            [6, 147, 117, 4, 148, 118],
            [6, 73, 45, 14, 74, 46],
            [11, 54, 24, 16, 55, 25],
            [30, 46, 16, 2, 47, 17],
            // 25
            [8, 132, 106, 4, 133, 107],
            [8, 75, 47, 13, 76, 48],
            [7, 54, 24, 22, 55, 25],
            [22, 45, 15, 13, 46, 16],
            // 26
            [10, 142, 114, 2, 143, 115],
            [19, 74, 46, 4, 75, 47],
            [28, 50, 22, 6, 51, 23],
            [33, 46, 16, 4, 47, 17],
            // 27
            [8, 152, 122, 4, 153, 123],
            [22, 73, 45, 3, 74, 46],
            [8, 53, 23, 26, 54, 24],
            [12, 45, 15, 28, 46, 16],
            // 28
            [3, 147, 117, 10, 148, 118],
            [3, 73, 45, 23, 74, 46],
            [4, 54, 24, 31, 55, 25],
            [11, 45, 15, 31, 46, 16],
            // 29
            [7, 146, 116, 7, 147, 117],
            [21, 73, 45, 7, 74, 46],
            [1, 53, 23, 37, 54, 24],
            [19, 45, 15, 26, 46, 16],
            // 30
            [5, 145, 115, 10, 146, 116],
            [19, 75, 47, 10, 76, 48],
            [15, 54, 24, 25, 55, 25],
            [23, 45, 15, 25, 46, 16],
            // 31
            [13, 145, 115, 3, 146, 116],
            [2, 74, 46, 29, 75, 47],
            [42, 54, 24, 1, 55, 25],
            [23, 45, 15, 28, 46, 16],
            // 32
            [17, 145, 115],
            [10, 74, 46, 23, 75, 47],
            [10, 54, 24, 35, 55, 25],
            [19, 45, 15, 35, 46, 16],
            // 33
            [17, 145, 115, 1, 146, 116],
            [14, 74, 46, 21, 75, 47],
            [29, 54, 24, 19, 55, 25],
            [11, 45, 15, 46, 46, 16],
            // 34
            [13, 145, 115, 6, 146, 116],
            [14, 74, 46, 23, 75, 47],
            [44, 54, 24, 7, 55, 25],
            [59, 46, 16, 1, 47, 17],
            // 35
            [12, 151, 121, 7, 152, 122],
            [12, 75, 47, 26, 76, 48],
            [39, 54, 24, 14, 55, 25],
            [22, 45, 15, 41, 46, 16],
            // 36
            [6, 151, 121, 14, 152, 122],
            [6, 75, 47, 34, 76, 48],
            [46, 54, 24, 10, 55, 25],
            [2, 45, 15, 64, 46, 16],
            // 37
            [17, 152, 122, 4, 153, 123],
            [29, 74, 46, 14, 75, 47],
            [49, 54, 24, 10, 55, 25],
            [24, 45, 15, 46, 46, 16],
            // 38
            [4, 152, 122, 18, 153, 123],
            [13, 74, 46, 32, 75, 47],
            [48, 54, 24, 14, 55, 25],
            [42, 45, 15, 32, 46, 16],
            // 39
            [20, 147, 117, 4, 148, 118],
            [40, 75, 47, 7, 76, 48],
            [43, 54, 24, 22, 55, 25],
            [10, 45, 15, 67, 46, 16],
            // 40
            [19, 148, 118, 6, 149, 119],
            [18, 75, 47, 31, 76, 48],
            [34, 54, 24, 34, 55, 25],
            [20, 45, 15, 61, 46, 16]
          ];
          var qrRSBlock = function(totalCount, dataCount) {
            var _this2 = {};
            _this2.totalCount = totalCount;
            _this2.dataCount = dataCount;
            return _this2;
          };
          var _this = {};
          var getRsBlockTable = function(typeNumber, errorCorrectionLevel) {
            switch (errorCorrectionLevel) {
              case QRErrorCorrectionLevel.L:
                return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
              case QRErrorCorrectionLevel.M:
                return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
              case QRErrorCorrectionLevel.Q:
                return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
              case QRErrorCorrectionLevel.H:
                return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
              default:
                return void 0;
            }
          };
          _this.getRSBlocks = function(typeNumber, errorCorrectionLevel) {
            var rsBlock = getRsBlockTable(typeNumber, errorCorrectionLevel);
            if (typeof rsBlock == "undefined") {
              throw "bad rs block @ typeNumber:" + typeNumber + "/errorCorrectionLevel:" + errorCorrectionLevel;
            }
            var length = rsBlock.length / 3;
            var list = [];
            for (var i = 0; i < length; i += 1) {
              var count = rsBlock[i * 3 + 0];
              var totalCount = rsBlock[i * 3 + 1];
              var dataCount = rsBlock[i * 3 + 2];
              for (var j = 0; j < count; j += 1) {
                list.push(qrRSBlock(totalCount, dataCount));
              }
            }
            return list;
          };
          return _this;
        }();
        var qrBitBuffer = function() {
          var _buffer = [];
          var _length = 0;
          var _this = {};
          _this.getBuffer = function() {
            return _buffer;
          };
          _this.getAt = function(index) {
            var bufIndex = Math.floor(index / 8);
            return (_buffer[bufIndex] >>> 7 - index % 8 & 1) == 1;
          };
          _this.put = function(num, length) {
            for (var i = 0; i < length; i += 1) {
              _this.putBit((num >>> length - i - 1 & 1) == 1);
            }
          };
          _this.getLengthInBits = function() {
            return _length;
          };
          _this.putBit = function(bit) {
            var bufIndex = Math.floor(_length / 8);
            if (_buffer.length <= bufIndex) {
              _buffer.push(0);
            }
            if (bit) {
              _buffer[bufIndex] |= 128 >>> _length % 8;
            }
            _length += 1;
          };
          return _this;
        };
        var qrNumber = function(data) {
          var _mode = QRMode.MODE_NUMBER;
          var _data = data;
          var _this = {};
          _this.getMode = function() {
            return _mode;
          };
          _this.getLength = function(buffer) {
            return _data.length;
          };
          _this.write = function(buffer) {
            var data2 = _data;
            var i = 0;
            while (i + 2 < data2.length) {
              buffer.put(strToNum(data2.substring(i, i + 3)), 10);
              i += 3;
            }
            if (i < data2.length) {
              if (data2.length - i == 1) {
                buffer.put(strToNum(data2.substring(i, i + 1)), 4);
              } else if (data2.length - i == 2) {
                buffer.put(strToNum(data2.substring(i, i + 2)), 7);
              }
            }
          };
          var strToNum = function(s) {
            var num = 0;
            for (var i = 0; i < s.length; i += 1) {
              num = num * 10 + chatToNum(s.charAt(i));
            }
            return num;
          };
          var chatToNum = function(c) {
            if ("0" <= c && c <= "9") {
              return c.charCodeAt(0) - "0".charCodeAt(0);
            }
            throw "illegal char :" + c;
          };
          return _this;
        };
        var qrAlphaNum = function(data) {
          var _mode = QRMode.MODE_ALPHA_NUM;
          var _data = data;
          var _this = {};
          _this.getMode = function() {
            return _mode;
          };
          _this.getLength = function(buffer) {
            return _data.length;
          };
          _this.write = function(buffer) {
            var s = _data;
            var i = 0;
            while (i + 1 < s.length) {
              buffer.put(
                getCode(s.charAt(i)) * 45 + getCode(s.charAt(i + 1)),
                11
              );
              i += 2;
            }
            if (i < s.length) {
              buffer.put(getCode(s.charAt(i)), 6);
            }
          };
          var getCode = function(c) {
            if ("0" <= c && c <= "9") {
              return c.charCodeAt(0) - "0".charCodeAt(0);
            } else if ("A" <= c && c <= "Z") {
              return c.charCodeAt(0) - "A".charCodeAt(0) + 10;
            } else {
              switch (c) {
                case " ":
                  return 36;
                case "$":
                  return 37;
                case "%":
                  return 38;
                case "*":
                  return 39;
                case "+":
                  return 40;
                case "-":
                  return 41;
                case ".":
                  return 42;
                case "/":
                  return 43;
                case ":":
                  return 44;
                default:
                  throw "illegal char :" + c;
              }
            }
          };
          return _this;
        };
        var qr8BitByte = function(data) {
          var _mode = QRMode.MODE_8BIT_BYTE;
          var _data = data;
          var _bytes = qrcode3.stringToBytes(data);
          var _this = {};
          _this.getMode = function() {
            return _mode;
          };
          _this.getLength = function(buffer) {
            return _bytes.length;
          };
          _this.write = function(buffer) {
            for (var i = 0; i < _bytes.length; i += 1) {
              buffer.put(_bytes[i], 8);
            }
          };
          return _this;
        };
        var qrKanji = function(data) {
          var _mode = QRMode.MODE_KANJI;
          var _data = data;
          var stringToBytes = qrcode3.stringToBytesFuncs["SJIS"];
          if (!stringToBytes) {
            throw "sjis not supported.";
          }
          !function(c, code) {
            var test = stringToBytes(c);
            if (test.length != 2 || (test[0] << 8 | test[1]) != code) {
              throw "sjis not supported.";
            }
          }("\u53CB", 38726);
          var _bytes = stringToBytes(data);
          var _this = {};
          _this.getMode = function() {
            return _mode;
          };
          _this.getLength = function(buffer) {
            return ~~(_bytes.length / 2);
          };
          _this.write = function(buffer) {
            var data2 = _bytes;
            var i = 0;
            while (i + 1 < data2.length) {
              var c = (255 & data2[i]) << 8 | 255 & data2[i + 1];
              if (33088 <= c && c <= 40956) {
                c -= 33088;
              } else if (57408 <= c && c <= 60351) {
                c -= 49472;
              } else {
                throw "illegal char at " + (i + 1) + "/" + c;
              }
              c = (c >>> 8 & 255) * 192 + (c & 255);
              buffer.put(c, 13);
              i += 2;
            }
            if (i < data2.length) {
              throw "illegal char at " + (i + 1);
            }
          };
          return _this;
        };
        var byteArrayOutputStream = function() {
          var _bytes = [];
          var _this = {};
          _this.writeByte = function(b) {
            _bytes.push(b & 255);
          };
          _this.writeShort = function(i) {
            _this.writeByte(i);
            _this.writeByte(i >>> 8);
          };
          _this.writeBytes = function(b, off, len) {
            off = off || 0;
            len = len || b.length;
            for (var i = 0; i < len; i += 1) {
              _this.writeByte(b[i + off]);
            }
          };
          _this.writeString = function(s) {
            for (var i = 0; i < s.length; i += 1) {
              _this.writeByte(s.charCodeAt(i));
            }
          };
          _this.toByteArray = function() {
            return _bytes;
          };
          _this.toString = function() {
            var s = "";
            s += "[";
            for (var i = 0; i < _bytes.length; i += 1) {
              if (i > 0) {
                s += ",";
              }
              s += _bytes[i];
            }
            s += "]";
            return s;
          };
          return _this;
        };
        var base64EncodeOutputStream = function() {
          var _buffer = 0;
          var _buflen = 0;
          var _length = 0;
          var _base64 = "";
          var _this = {};
          var writeEncoded = function(b) {
            _base64 += String.fromCharCode(encode(b & 63));
          };
          var encode = function(n) {
            if (n < 0) {
            } else if (n < 26) {
              return 65 + n;
            } else if (n < 52) {
              return 97 + (n - 26);
            } else if (n < 62) {
              return 48 + (n - 52);
            } else if (n == 62) {
              return 43;
            } else if (n == 63) {
              return 47;
            }
            throw "n:" + n;
          };
          _this.writeByte = function(n) {
            _buffer = _buffer << 8 | n & 255;
            _buflen += 8;
            _length += 1;
            while (_buflen >= 6) {
              writeEncoded(_buffer >>> _buflen - 6);
              _buflen -= 6;
            }
          };
          _this.flush = function() {
            if (_buflen > 0) {
              writeEncoded(_buffer << 6 - _buflen);
              _buffer = 0;
              _buflen = 0;
            }
            if (_length % 3 != 0) {
              var padlen = 3 - _length % 3;
              for (var i = 0; i < padlen; i += 1) {
                _base64 += "=";
              }
            }
          };
          _this.toString = function() {
            return _base64;
          };
          return _this;
        };
        var base64DecodeInputStream = function(str) {
          var _str = str;
          var _pos = 0;
          var _buffer = 0;
          var _buflen = 0;
          var _this = {};
          _this.read = function() {
            while (_buflen < 8) {
              if (_pos >= _str.length) {
                if (_buflen == 0) {
                  return -1;
                }
                throw "unexpected end of file./" + _buflen;
              }
              var c = _str.charAt(_pos);
              _pos += 1;
              if (c == "=") {
                _buflen = 0;
                return -1;
              } else if (c.match(/^\s$/)) {
                continue;
              }
              _buffer = _buffer << 6 | decode(c.charCodeAt(0));
              _buflen += 6;
            }
            var n = _buffer >>> _buflen - 8 & 255;
            _buflen -= 8;
            return n;
          };
          var decode = function(c) {
            if (65 <= c && c <= 90) {
              return c - 65;
            } else if (97 <= c && c <= 122) {
              return c - 97 + 26;
            } else if (48 <= c && c <= 57) {
              return c - 48 + 52;
            } else if (c == 43) {
              return 62;
            } else if (c == 47) {
              return 63;
            } else {
              throw "c:" + c;
            }
          };
          return _this;
        };
        var gifImage = function(width, height) {
          var _width = width;
          var _height = height;
          var _data = new Array(width * height);
          var _this = {};
          _this.setPixel = function(x, y, pixel) {
            _data[y * _width + x] = pixel;
          };
          _this.write = function(out) {
            out.writeString("GIF87a");
            out.writeShort(_width);
            out.writeShort(_height);
            out.writeByte(128);
            out.writeByte(0);
            out.writeByte(0);
            out.writeByte(0);
            out.writeByte(0);
            out.writeByte(0);
            out.writeByte(255);
            out.writeByte(255);
            out.writeByte(255);
            out.writeString(",");
            out.writeShort(0);
            out.writeShort(0);
            out.writeShort(_width);
            out.writeShort(_height);
            out.writeByte(0);
            var lzwMinCodeSize = 2;
            var raster = getLZWRaster(lzwMinCodeSize);
            out.writeByte(lzwMinCodeSize);
            var offset = 0;
            while (raster.length - offset > 255) {
              out.writeByte(255);
              out.writeBytes(raster, offset, 255);
              offset += 255;
            }
            out.writeByte(raster.length - offset);
            out.writeBytes(raster, offset, raster.length - offset);
            out.writeByte(0);
            out.writeString(";");
          };
          var bitOutputStream = function(out) {
            var _out = out;
            var _bitLength = 0;
            var _bitBuffer = 0;
            var _this2 = {};
            _this2.write = function(data, length) {
              if (data >>> length != 0) {
                throw "length over";
              }
              while (_bitLength + length >= 8) {
                _out.writeByte(255 & (data << _bitLength | _bitBuffer));
                length -= 8 - _bitLength;
                data >>>= 8 - _bitLength;
                _bitBuffer = 0;
                _bitLength = 0;
              }
              _bitBuffer = data << _bitLength | _bitBuffer;
              _bitLength = _bitLength + length;
            };
            _this2.flush = function() {
              if (_bitLength > 0) {
                _out.writeByte(_bitBuffer);
              }
            };
            return _this2;
          };
          var getLZWRaster = function(lzwMinCodeSize) {
            var clearCode = 1 << lzwMinCodeSize;
            var endCode = (1 << lzwMinCodeSize) + 1;
            var bitLength = lzwMinCodeSize + 1;
            var table = lzwTable();
            for (var i = 0; i < clearCode; i += 1) {
              table.add(String.fromCharCode(i));
            }
            table.add(String.fromCharCode(clearCode));
            table.add(String.fromCharCode(endCode));
            var byteOut = byteArrayOutputStream();
            var bitOut = bitOutputStream(byteOut);
            bitOut.write(clearCode, bitLength);
            var dataIndex = 0;
            var s = String.fromCharCode(_data[dataIndex]);
            dataIndex += 1;
            while (dataIndex < _data.length) {
              var c = String.fromCharCode(_data[dataIndex]);
              dataIndex += 1;
              if (table.contains(s + c)) {
                s = s + c;
              } else {
                bitOut.write(table.indexOf(s), bitLength);
                if (table.size() < 4095) {
                  if (table.size() == 1 << bitLength) {
                    bitLength += 1;
                  }
                  table.add(s + c);
                }
                s = c;
              }
            }
            bitOut.write(table.indexOf(s), bitLength);
            bitOut.write(endCode, bitLength);
            bitOut.flush();
            return byteOut.toByteArray();
          };
          var lzwTable = function() {
            var _map = {};
            var _size = 0;
            var _this2 = {};
            _this2.add = function(key) {
              if (_this2.contains(key)) {
                throw "dup key:" + key;
              }
              _map[key] = _size;
              _size += 1;
            };
            _this2.size = function() {
              return _size;
            };
            _this2.indexOf = function(key) {
              return _map[key];
            };
            _this2.contains = function(key) {
              return typeof _map[key] != "undefined";
            };
            return _this2;
          };
          return _this;
        };
        var createDataURL = function(width, height, getPixel) {
          var gif = gifImage(width, height);
          for (var y = 0; y < height; y += 1) {
            for (var x = 0; x < width; x += 1) {
              gif.setPixel(x, y, getPixel(x, y));
            }
          }
          var b = byteArrayOutputStream();
          gif.write(b);
          var base64 = base64EncodeOutputStream();
          var bytes = b.toByteArray();
          for (var i = 0; i < bytes.length; i += 1) {
            base64.writeByte(bytes[i]);
          }
          base64.flush();
          return "data:image/gif;base64," + base64;
        };
        return qrcode3;
      }();
      !function() {
        qrcode2.stringToBytesFuncs["UTF-8"] = function(s) {
          function toUTF8Array(str) {
            var utf8 = [];
            for (var i = 0; i < str.length; i++) {
              var charcode = str.charCodeAt(i);
              if (charcode < 128) utf8.push(charcode);
              else if (charcode < 2048) {
                utf8.push(
                  192 | charcode >> 6,
                  128 | charcode & 63
                );
              } else if (charcode < 55296 || charcode >= 57344) {
                utf8.push(
                  224 | charcode >> 12,
                  128 | charcode >> 6 & 63,
                  128 | charcode & 63
                );
              } else {
                i++;
                charcode = 65536 + ((charcode & 1023) << 10 | str.charCodeAt(i) & 1023);
                utf8.push(
                  240 | charcode >> 18,
                  128 | charcode >> 12 & 63,
                  128 | charcode >> 6 & 63,
                  128 | charcode & 63
                );
              }
            }
            return utf8;
          }
          return toUTF8Array(s);
        };
      }();
      (function(factory) {
        if (typeof define === "function" && define.amd) {
          define([], factory);
        } else if (typeof exports === "object") {
          module.exports = factory();
        }
      })(function() {
        return qrcode2;
      });
    }
  });

  // tv-src/tv.js
  var import_qrcode_generator = __toESM(require_qrcode(), 1);

  // tv-src/templates.js
  var THEMES = {
    dark: { bn: "\u0997\u09BE\u09A2\u09BC \u0995\u09CD\u09AF\u09BE\u09AB\u09C7", en: "Dark caf\xE9", bg: "#14100e", bg2: "#2c201a", ink: "#f6efe9", muted: "#c9b7ab", accent: "#d9a35a", card: "rgba(255,255,255,.06)", line: "rgba(217,163,90,.35)", disp: "'Playfair Display','Noto Serif Bengali',serif" },
    cream: { bn: "\u0995\u09CD\u09B0\u09BF\u09AE \u09AC\u09C7\u0995\u09BE\u09B0\u09BF", en: "Cream bakery", bg: "#f7efe3", bg2: "#ead8bf", ink: "#2b1d14", muted: "#7b6556", accent: "#b4532a", card: "#ffffff", line: "rgba(180,83,42,.3)", disp: "'Playfair Display','Noto Serif Bengali',serif" },
    red: { bn: "\u09B2\u09BE\u09B2 \u0985\u09AB\u09BE\u09B0", en: "Hot red", bg: "#b0121c", bg2: "#e0352b", ink: "#ffffff", muted: "#ffd9cf", accent: "#ffd23f", card: "rgba(0,0,0,.2)", line: "rgba(255,210,63,.45)", disp: "'Bebas Neue','Anek Bangla',sans-serif" },
    green: { bn: "\u09B8\u09AC\u09C1\u099C \u09A4\u09BE\u099C\u09BE", en: "Fresh green", bg: "#0e3b2c", bg2: "#1e6a4e", ink: "#ffffff", muted: "#cde8da", accent: "#f2c14e", card: "rgba(255,255,255,.08)", line: "rgba(242,193,78,.4)", disp: "'Poppins','Hind Siliguri',sans-serif" },
    navy: { bn: "\u09A8\u09C0\u09B2 \u09AC\u09CD\u09AF\u09BE\u0982\u0995", en: "Corporate navy", bg: "#0b1f44", bg2: "#1c3f7a", ink: "#ffffff", muted: "#c8d5ee", accent: "#f5b301", card: "rgba(255,255,255,.08)", line: "rgba(245,179,1,.4)", disp: "'Montserrat','Hind Siliguri',sans-serif" },
    white: { bn: "\u09B8\u09BE\u09A6\u09BE \u09AA\u09B0\u09BF\u09B7\u09CD\u0995\u09BE\u09B0", en: "Clean white", bg: "#ffffff", bg2: "#eef1f5", ink: "#151a22", muted: "#5e6776", accent: "#e4572e", card: "#f3f5f8", line: "rgba(228,87,46,.3)", disp: "'Oswald','Anek Bangla',sans-serif" }
  };
  var I = (name, price, old, desc) => ({ name, price, old: old || "", desc: desc || "" });
  var TEMPLATES = [
    {
      id: "menu",
      icon: "\u{1F4CB}",
      bn: "\u09AE\u09C7\u09A8\u09C1 \u09A4\u09BE\u09B2\u09BF\u0995\u09BE",
      en: "Menu list",
      theme: "dark",
      uses: ["title", "sub", "items", "footer"],
      sample: { title: "Coffee & Tea", sub: "Freshly brewed, every cup", footer: "All prices include VAT", items: [I("Espresso", "150", "", "Double shot"), I("Cappuccino", "220", "", "Foamed milk"), I("Caf\xE9 Latte", "230"), I("Masala Tea", "60", "", "Ginger & cardamom"), I("Cold Coffee", "250"), I("Iced Americano", "200"), I("Hot Chocolate", "240"), I("Lemon Tea", "70")] }
    },
    {
      id: "menuPhoto",
      icon: "\u{1F37D}\uFE0F",
      bn: "\u099B\u09AC\u09BF\u09B8\u09B9 \u09AE\u09C7\u09A8\u09C1",
      en: "Menu with photo",
      theme: "cream",
      uses: ["title", "sub", "image", "items", "footer"],
      sample: { title: "Bakery", sub: "Baked fresh every morning", footer: "Order at the counter", items: [I("Butter Croissant", "180"), I("Chocolate Croissant", "220"), I("Danish Pastry", "200"), I("Red Velvet Cake", "320", "", "per slice"), I("Blueberry Cheesecake", "380")] }
    },
    {
      id: "offer",
      icon: "\u{1F3F7}\uFE0F",
      bn: "\u0985\u09AB\u09BE\u09B0 / \u099B\u09BE\u09A1\u09BC",
      en: "Offer / sale",
      theme: "red",
      uses: ["badge", "title", "sub", "image", "price", "footer"],
      sample: { badge: "30% OFF", title: "Weekend Feast", sub: "Family platter for four", footer: "Friday & Saturday only", items: [I("", "1,490", "2,100")] }
    },
    {
      id: "combo",
      icon: "\u{1F371}",
      bn: "\u0995\u09AE\u09CD\u09AC\u09CB \u0985\u09AB\u09BE\u09B0",
      en: "Combo deals",
      theme: "navy",
      uses: ["title", "sub", "items", "footer"],
      sample: { title: "Combo Deals", sub: "Better together, better price", footer: "Offer valid till 31 December", items: [I("Burger Combo", "420", "520", "Burger, fries, drink"), I("Pizza Combo", "790", "950", '10" pizza, garlic bread, 2 drinks'), I("Coffee Break", "360", "450", "Cappuccino & cake")] }
    },
    {
      id: "special",
      icon: "\u2B50",
      bn: "\u0986\u099C\u0995\u09C7\u09B0 \u09B8\u09CD\u09AA\u09C7\u09B6\u09BE\u09B2",
      en: "Today's special",
      theme: "dark",
      uses: ["badge", "title", "sub", "image", "price", "footer"],
      sample: { badge: "TODAY'S SPECIAL", title: "Kacchi Biryani", sub: "Slow-cooked mutton, aromatic rice, borhani", footer: "Served 12 PM \u2013 4 PM", items: [I("", "399", "")] }
    },
    {
      id: "rates",
      icon: "\u{1F4B1}",
      bn: "\u09B0\u09C7\u099F \u09AC\u09CB\u09B0\u09CD\u09A1 (\u09AC\u09CD\u09AF\u09BE\u0982\u0995 / \u09AE\u09C1\u09A6\u09CD\u09B0\u09BE / \u09B8\u09CB\u09A8\u09BE)",
      en: "Rate board (bank / currency / gold)",
      theme: "navy",
      uses: ["title", "sub", "cols", "items", "footer"],
      sample: { title: "Exchange Rates", sub: "Updated today, 10:00 AM", col1: "Buy", col2: "Sell", footer: "Rates may change without notice", items: [I("US Dollar (USD)", "121.50", "122.50"), I("Euro (EUR)", "131.20", "133.00"), I("British Pound (GBP)", "153.40", "155.80"), I("Saudi Riyal (SAR)", "32.10", "32.70"), I("Indian Rupee (INR)", "1.42", "1.48")] }
    },
    {
      id: "notice",
      icon: "\u{1F4E2}",
      bn: "\u09A8\u09CB\u099F\u09BF\u09B6 / \u0998\u09CB\u09B7\u09A3\u09BE",
      en: "Notice / announcement",
      theme: "white",
      uses: ["badge", "title", "sub", "footer"],
      sample: { badge: "\u{1F4E2}", title: "Notice", sub: "The branch will remain closed on 16 December\nfor Victory Day.\n\nOnline service is open as usual.", footer: "Thank you for your understanding" }
    },
    {
      id: "hours",
      icon: "\u{1F558}",
      bn: "\u0996\u09CB\u09B2\u09BE\u09B0 \u09B8\u09AE\u09AF\u09BC",
      en: "Opening hours",
      theme: "green",
      uses: ["title", "sub", "items", "footer"],
      sample: { title: "Opening Hours", sub: "We are open every day", footer: "Kitchen closes 30 minutes earlier", items: [I("Saturday \u2013 Thursday", "8:00 AM \u2013 11:00 PM"), I("Friday", "2:00 PM \u2013 11:00 PM"), I("Public holidays", "10:00 AM \u2013 10:00 PM")] }
    },
    {
      id: "welcome",
      icon: "\u{1F44B}",
      bn: "\u09B8\u09CD\u09AC\u09BE\u0997\u09A4\u09AE",
      en: "Welcome",
      theme: "cream",
      uses: ["badge", "title", "sub", "image", "footer"],
      sample: { badge: "WELCOME TO", title: "Indulge", sub: "Food & Beverage", footer: "Free Wi-Fi \xB7 Ask our staff for the password" }
    },
    {
      id: "happy",
      icon: "\u{1F389}",
      bn: "\u09B9\u09CD\u09AF\u09BE\u09AA\u09BF \u0986\u0993\u09AF\u09BC\u09BE\u09B0 / \u09B8\u09AE\u09AF\u09BC\u09B8\u09C0\u09AE\u09BF\u09A4",
      en: "Happy hour / limited time",
      theme: "green",
      uses: ["badge", "title", "sub", "image", "footer"],
      sample: { badge: "4 PM \u2013 7 PM", title: "Happy Hour", sub: "Buy 1 coffee, get 1 free", footer: "Every day this week" }
    }
  ];
  var TEMPLATE_BY_ID = {};
  TEMPLATES.forEach((t) => {
    TEMPLATE_BY_ID[t.id] = t;
  });
  var esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  var br = (s) => esc(s).replace(/\n/g, "<br>");
  var fitK = (n, few, many) => n <= few ? 1 : Math.max(0.55, 1 - (n - few) / (many - few) * 0.45);
  function tplHtml(it, src, remote) {
    const t = TEMPLATE_BY_ID[it.tpl] || TEMPLATES[0];
    const th = THEMES[it.theme] || THEMES[t.theme] || THEMES.dark;
    const v = `--bg:${th.bg};--bg2:${th.bg2};--ink:${th.ink};--muted:${th.muted};--ac:${th.accent};--card:${th.card};--line:${th.line};--disp:${th.disp}`;
    const items = (it.items || []).filter((x) => x && (x.name || x.price || x.desc)).slice(0, 16);
    const cur = it.cur == null ? "\u09F3" : String(it.cur);
    const money = (p) => p === "" || p == null ? "" : /^[\d.,\s]+$/.test(String(p)) ? `${esc(cur)}${cur && !/\s$/.test(cur) ? " " : ""}${esc(p)}` : esc(p);
    const img = (u, cls) => {
      if (!u) return "";
      const s = src ? src(u) : u, r = remote ? remote(u) : "";
      return `<img class="${cls}" src="${esc(s)}"${r && r !== s ? ` data-remote="${esc(r)}"` : ""} alt="">`;
    };
    const head = `<div class="tp-head">${it.badge && t.uses.indexOf("badge") >= 0 ? `<div class="tp-badge">${esc(it.badge)}</div>` : ""}<div class="tp-title">${esc(it.title)}</div>${it.sub ? `<div class="tp-sub">${br(it.sub)}</div>` : ""}<div class="tp-rule"></div></div>`;
    const foot = it.footer ? `<div class="tp-foot">${esc(it.footer)}</div>` : "";
    const row = (x) => `<div class="tp-row"><div class="tp-rl"><span class="tp-name">${esc(x.name)}</span><span class="tp-dots"></span><span class="tp-price">${money(x.price)}</span></div>${x.desc ? `<div class="tp-desc">${esc(x.desc)}</div>` : ""}</div>`;
    const first = items[0] || {};
    let body = "";
    switch (t.id) {
      case "menu": {
        const k = fitK(items.length, 8, 16), half = Math.ceil(items.length / 2);
        body = `<div class="tp-pad">${head}<div class="tp-cols" style="font-size:${Math.round(60 * k)}px"><div class="tp-col">${items.slice(0, half).map(row).join("")}</div><div class="tp-col">${items.slice(half).map(row).join("")}</div></div><div class="tp-col1" style="font-size:${Math.round(58 * fitK(items.length, 9, 16))}px">${items.map(row).join("")}</div>${foot}</div>`;
        break;
      }
      case "menuPhoto": {
        const k = fitK(items.length, 5, 12);
        body = `<div class="tp-split"><div class="tp-ph">${img(it.image, "tp-cover") || '<div class="tp-noimg">\u{1F37D}\uFE0F</div>'}</div><div class="tp-side">${head}<div class="tp-col1 tp-show" style="font-size:${Math.round(54 * k)}px">${items.map(row).join("")}</div>${foot}</div></div>`;
        break;
      }
      case "offer":
        body = `${img(it.image, "tp-bgimg")}<div class="tp-shade"></div><div class="tp-offer">${it.badge ? `<div class="tp-burst">${esc(it.badge)}</div>` : ""}<div class="tp-title">${esc(it.title)}</div>${it.sub ? `<div class="tp-sub">${br(it.sub)}</div>` : ""}
        <div class="tp-prices">${first.price ? `<span class="tp-now">${money(first.price)}</span>` : ""}${first.old ? `<span class="tp-was">${money(first.old)}</span>` : ""}</div>${foot}</div>`;
        break;
      case "combo":
        body = `<div class="tp-pad">${head}<div class="tp-cards">${items.slice(0, 3).map((x, i) => `<div class="tp-card"><div class="tp-cn">${i + 1}</div><div class="tp-name">${esc(x.name)}</div>${x.desc ? `<div class="tp-desc">${esc(x.desc)}</div>` : ""}<div class="tp-cp">${x.old ? `<span class="tp-was">${money(x.old)}</span>` : ""}<span class="tp-now">${money(x.price)}</span></div></div>`).join("")}</div>${foot}</div>`;
        break;
      case "special":
        body = `<div class="tp-spec"><div class="tp-st">${it.badge ? `<div class="tp-badge">${esc(it.badge)}</div>` : ""}<div class="tp-title">${esc(it.title)}</div>${it.sub ? `<div class="tp-sub">${br(it.sub)}</div>` : ""}
        ${first.price ? `<div class="tp-tag"><span>${money(first.price)}</span></div>` : ""}${foot}</div><div class="tp-sp">${img(it.image, "tp-round") || '<div class="tp-round tp-noimg">\u2B50</div>'}</div></div>`;
        break;
      case "rates": {
        const k = fitK(items.length, 6, 14);
        body = `<div class="tp-pad">${head}<div class="tp-table" style="font-size:${Math.round(56 * k)}px"><div class="tp-tr tp-th"><span></span><b>${esc(it.col1 || "")}</b><b>${esc(it.col2 || "")}</b></div>
        ${items.map((x) => `<div class="tp-tr"><span>${esc(x.name)}</span><b>${esc(x.price)}</b><b>${esc(x.old)}</b></div>`).join("")}</div>${foot}</div>`;
        break;
      }
      case "notice":
        body = `<div class="tp-band"></div><div class="tp-pad tp-note">${it.badge ? `<div class="tp-icon">${esc(it.badge)}</div>` : ""}<div class="tp-title">${esc(it.title)}</div><div class="tp-rule"></div>${it.sub ? `<div class="tp-body">${br(it.sub)}</div>` : ""}${foot}</div>`;
        break;
      case "hours":
        body = `<div class="tp-pad">${head}<div class="tp-hours">${items.map((x) => `<div class="tp-hr"><span>${esc(x.name)}</span><b>${esc(x.price)}</b></div>`).join("")}</div>${foot}</div>`;
        break;
      case "welcome":
        body = `<div class="tp-wel">${img(it.image, "tp-logo")}${it.badge ? `<div class="tp-badge">${esc(it.badge)}</div>` : ""}<div class="tp-title">${esc(it.title)}</div>${it.sub ? `<div class="tp-sub">${br(it.sub)}</div>` : ""}<div class="tp-rule"></div>${foot}</div>`;
        break;
      case "happy":
        body = `${img(it.image, "tp-bgimg")}<div class="tp-shade"></div><div class="tp-happy"><div class="tp-title">${esc(it.title)}</div>${it.badge ? `<div class="tp-time">${esc(it.badge)}</div>` : ""}${it.sub ? `<div class="tp-sub">${br(it.sub)}</div>` : ""}${foot}</div>`;
        break;
      default:
    }
    return `<div class="tp tpl-${t.id}${it.image ? " tp-hasimg" : ""}" style="${v}">${body}</div>`;
  }
  var TPL_CSS = `
.tp{position:relative;width:1920px;height:1080px;overflow:hidden;background:var(--bg);background-image:radial-gradient(1400px 900px at 30% 20%,var(--bg2),var(--bg) 70%);color:var(--ink);font-family:'Poppins','Hind Siliguri',sans-serif;transform-origin:0 0;line-height:1.2}
.tp.sl-port{width:1080px;height:1920px}
.tp *{box-sizing:border-box}
.tp-pad{position:absolute;top:0;left:0;right:0;bottom:0;padding:80px 110px 70px;display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-orient:vertical;-webkit-flex-direction:column;flex-direction:column}
.sl-port .tp-pad{padding:110px 80px 90px}
.tp-head{text-align:center;margin-bottom:46px}
.tp-badge{display:inline-block;font-family:'Montserrat','Hind Siliguri',sans-serif;font-weight:700;letter-spacing:.22em;font-size:30px;color:var(--ac);border:2px solid var(--line);border-radius:60px;padding:10px 30px;margin-bottom:22px}
.tp-title{font-family:var(--disp);font-weight:700;font-size:120px;line-height:1.02;color:var(--ink)}
.sl-port .tp-title{font-size:110px}
.tp-sub{font-size:40px;color:var(--muted);margin-top:16px}
.tp-rule{width:200px;height:4px;margin:32px auto 0;background:var(--ac);border-radius:4px}
.tp-foot{margin-top:auto;text-align:center;font-size:32px;color:var(--muted);padding-top:30px}
.tp-cols{margin:auto 0;-webkit-box-align:start;-webkit-align-items:flex-start;align-items:flex-start;display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-pack:justify;-webkit-justify-content:space-between;justify-content:space-between}
.tp-col{width:47%}
.tp-col1{display:none}
.sl-port .tp-cols{display:none}
.sl-port .tp-col1,.tp-col1.tp-show{display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-orient:vertical;-webkit-flex-direction:column;flex-direction:column;-webkit-box-pack:center;-webkit-justify-content:center;justify-content:center;-webkit-box-flex:1;-webkit-flex:1;flex:1}
.tp-row{margin-bottom:.62em}
.tp-rl{display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-align:end;-webkit-align-items:flex-end;align-items:flex-end}
.tp-name{font-weight:600;color:var(--ink)}
.tp-dots{-webkit-box-flex:1;-webkit-flex:1;flex:1;border-bottom:3px dotted var(--line);margin:0 .4em .28em}
.tp-price{font-weight:700;color:var(--ac);white-space:nowrap}
.tp-desc{font-size:.62em;color:var(--muted);margin-top:.15em}
.tp-split{position:absolute;top:0;left:0;right:0;bottom:0;display:-webkit-box;display:-webkit-flex;display:flex}
.tp-ph{width:44%;height:100%;position:relative;overflow:hidden;background:var(--bg2)}
.tp-side{-webkit-box-flex:1;-webkit-flex:1;flex:1;padding:80px 90px 70px;display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-orient:vertical;-webkit-flex-direction:column;flex-direction:column}
.sl-port .tp-split{-webkit-box-orient:vertical;-webkit-flex-direction:column;flex-direction:column}
.sl-port .tp-ph{width:100%;height:38%}
.sl-port .tp-side{padding:70px 80px 80px}
.tp-cover,.tp-bgimg{position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover}
.tp-noimg{position:absolute;top:0;left:0;width:100%;height:100%;display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-align:center;-webkit-align-items:center;align-items:center;-webkit-box-pack:center;-webkit-justify-content:center;justify-content:center;font-size:220px;opacity:.5}
.tp-shade{position:absolute;top:0;left:0;right:0;bottom:0;background:-webkit-linear-gradient(left,var(--bg) 0%,rgba(0,0,0,.55) 55%,rgba(0,0,0,0) 100%);background:linear-gradient(90deg,var(--bg) 0%,rgba(0,0,0,.55) 55%,rgba(0,0,0,0) 100%)}
.tp:not(.tp-hasimg) .tp-shade{display:none}
.sl-port .tp-shade{background:-webkit-linear-gradient(bottom,var(--bg) 0%,rgba(0,0,0,.5) 55%,rgba(0,0,0,0) 100%);background:linear-gradient(0deg,var(--bg) 0%,rgba(0,0,0,.5) 55%,rgba(0,0,0,0) 100%)}
.tp-offer,.tp-happy{position:absolute;left:120px;top:0;bottom:0;width:980px;display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-orient:vertical;-webkit-flex-direction:column;flex-direction:column;-webkit-box-pack:center;-webkit-justify-content:center;justify-content:center}
.sl-port .tp-offer,.sl-port .tp-happy{left:80px;right:80px;width:auto;top:auto;bottom:110px;-webkit-box-pack:end;-webkit-justify-content:flex-end;justify-content:flex-end}
.tp-offer .tp-title{font-size:170px}
.tp-burst{-webkit-align-self:flex-start;align-self:flex-start;background:var(--ac);color:#1b1205;font-family:'Montserrat','Hind Siliguri',sans-serif;font-weight:800;font-size:54px;padding:18px 40px;border-radius:20px;margin-bottom:30px;-webkit-transform:rotate(-3deg);transform:rotate(-3deg)}
.tp-prices{margin-top:36px;display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-align:baseline;-webkit-align-items:baseline;align-items:baseline}
.tp-now{font-family:'Montserrat','Hind Siliguri',sans-serif;font-weight:800;font-size:140px;color:var(--ac);line-height:1}
.tp-was{font-size:60px;color:var(--muted);text-decoration:line-through;margin-left:30px}
.tp-offer .tp-foot,.tp-happy .tp-foot{margin-top:40px;text-align:left;padding-top:0}
.tp-cards{-webkit-box-flex:1;-webkit-flex:1;flex:1;display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-pack:justify;-webkit-justify-content:space-between;justify-content:space-between}
.tp-card{width:31.5%;background:var(--card);border:2px solid var(--line);border-radius:40px;padding:46px 40px;display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-orient:vertical;-webkit-flex-direction:column;flex-direction:column;position:relative}
.sl-port .tp-cards{-webkit-box-orient:vertical;-webkit-flex-direction:column;flex-direction:column}
.sl-port .tp-card{width:100%;margin-bottom:34px;-webkit-box-flex:1;-webkit-flex:1;flex:1}
.tp-cn{position:absolute;top:-28px;left:40px;width:62px;height:62px;border-radius:50%;background:var(--ac);color:#1b1205;font-weight:800;font-size:34px;text-align:center;line-height:62px}
.tp-card .tp-name{font-size:56px;line-height:1.1}
.tp-card .tp-desc{font-size:32px;margin-top:14px}
.tp-cp{margin-top:auto;padding-top:24px}
.tp-card .tp-now{font-size:96px}
.tp-card .tp-was{font-size:44px;margin:0 0 0 0;display:block}
.tp-spec{position:absolute;top:0;left:0;right:0;bottom:0;display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-align:center;-webkit-align-items:center;align-items:center;padding:0 110px}
.tp-st{width:50%}
.tp-sp{width:50%;display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-pack:center;-webkit-justify-content:center;justify-content:center}
.tp-round{width:780px;height:780px;border-radius:50%;object-fit:cover;border:14px solid var(--line);box-shadow:0 40px 90px rgba(0,0,0,.45);position:relative}
.sl-port .tp-spec{-webkit-box-orient:vertical;-webkit-flex-direction:column-reverse;flex-direction:column-reverse;-webkit-box-pack:center;-webkit-justify-content:center;justify-content:center;padding:80px;text-align:center}
.sl-port .tp-st,.sl-port .tp-sp{width:100%}
.sl-port .tp-round{width:760px;height:760px;margin-bottom:70px}
.tp-spec .tp-title{font-size:130px}
.tp-tag{display:inline-block;margin-top:46px;background:var(--ac);color:#1b1205;border-radius:30px;padding:16px 46px}
.tp-tag span{font-family:'Montserrat','Hind Siliguri',sans-serif;font-weight:800;font-size:100px}
.tp-spec .tp-foot{text-align:left;margin-top:40px}
.sl-port .tp-spec .tp-foot{text-align:center}
.tp-table{-webkit-box-flex:1;-webkit-flex:1;flex:1}
.tp-tr{display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-align:center;-webkit-align-items:center;align-items:center;padding:.42em .7em;border-radius:.3em}
.tp-tr:nth-child(even){background:var(--card)}
.tp-tr span{-webkit-box-flex:1;-webkit-flex:1;flex:1;font-weight:600}
.tp-tr b{width:22%;text-align:right;color:var(--ac);font-family:'Montserrat','Hind Siliguri',sans-serif}
.sl-port .tp-tr b{width:26%}
.tp-th{background:none!important;font-size:.7em}
.tp-th b{color:var(--muted)}
.tp-band{position:absolute;left:0;top:0;bottom:0;width:36px;background:var(--ac)}
.sl-port .tp-band{width:auto;right:0;bottom:auto;height:30px}
.tp-note{text-align:center;-webkit-box-pack:center;-webkit-justify-content:center;justify-content:center}
.tp-icon{font-size:140px;margin-bottom:10px}
.tp-body{font-size:58px;line-height:1.45;margin-top:46px;color:var(--ink)}
.tp-note .tp-foot{margin-top:60px}
.tp-hours{-webkit-box-flex:1;-webkit-flex:1;flex:1;display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-orient:vertical;-webkit-flex-direction:column;flex-direction:column;-webkit-box-pack:center;-webkit-justify-content:center;justify-content:center;max-width:1300px;width:100%;margin:0 auto}
.tp-hr{display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-pack:justify;-webkit-justify-content:space-between;justify-content:space-between;font-size:58px;padding:28px 0;border-bottom:3px solid var(--line)}
.sl-port .tp-hr{display:block;text-align:center;font-size:56px}
.sl-port .tp-hr b{display:block;margin-top:10px}
.tp-hr b{color:var(--ac)}
.tp-wel{position:absolute;top:0;left:0;right:0;bottom:0;display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-orient:vertical;-webkit-flex-direction:column;flex-direction:column;-webkit-box-align:center;-webkit-align-items:center;align-items:center;-webkit-box-pack:center;-webkit-justify-content:center;justify-content:center;text-align:center;padding:80px}
.tp-logo{max-width:640px;max-height:300px;object-fit:contain;margin-bottom:50px}
.tp-wel .tp-title{font-size:200px}
.tp-wel .tp-sub{font-size:58px}
.tp-wel .tp-foot{margin-top:60px}
.tp-happy .tp-title{font-size:190px}
.tp-time{-webkit-align-self:flex-start;align-self:flex-start;font-family:'Montserrat','Hind Siliguri',sans-serif;font-weight:800;font-size:76px;color:#1b1205;background:var(--ac);border-radius:24px;padding:14px 40px;margin:26px 0 10px}
.tp-happy .tp-sub{font-size:60px;color:var(--ink)}
`;
  function ensureTplCss(doc) {
    const d = doc || document;
    if (d.getElementById("tp-css")) return;
    const s = d.createElement("style");
    s.id = "tp-css";
    s.textContent = TPL_CSS;
    (d.head || d.documentElement).appendChild(s);
  }

  // tv-src/tv.js
  (function() {
    "use strict";
    if (!Object.entries) Object.entries = (o) => Object.keys(o).map((k) => [k, o[k]]);
    if (!Object.values) Object.values = (o) => Object.keys(o).map((k) => o[k]);
    if (!String.prototype.padStart) {
      String.prototype.padStart = function(n, c) {
        let s = String(this);
        c = c == null ? " " : String(c);
        while (s.length < n) s = c + s;
        return s.slice(-Math.max(n, String(this).length));
      };
    }
    if (window.NodeList && !NodeList.prototype.forEach) NodeList.prototype.forEach = Array.prototype.forEach;
    const qs = (o) => Object.keys(o).map((k) => encodeURIComponent(k) + "=" + encodeURIComponent(o[k] == null ? "" : o[k])).join("&");
    const A = window.Android || null;
    const useBridgeStore = !!(A && A.storeGet);
    const store = {
      get(k, d) {
        try {
          const v = useBridgeStore ? A.storeGet(k) : localStorage.getItem("htv." + k);
          return v == null || v === "" ? d : JSON.parse(v);
        } catch (e) {
          return d;
        }
      },
      set(k, v) {
        try {
          if (useBridgeStore) A.storeSet(k, JSON.stringify(v));
          else localStorage.setItem("htv." + k, JSON.stringify(v));
        } catch (e) {
        }
      },
      del(k) {
        try {
          if (useBridgeStore) A.storeSet(k, "");
          else localStorage.removeItem("htv." + k);
        } catch (e) {
        }
      }
    };
    function loadConfig() {
      if (A) {
        try {
          return JSON.parse(A.getConfig());
        } catch (e) {
        }
      }
      const q = new URLSearchParams(location.search);
      let id = store.get("browserId");
      if (!id) {
        id = "browser-" + Math.random().toString(36).slice(2, 10);
        store.set("browserId", id);
      }
      return {
        serverUrl: location.protocol.startsWith("http") ? location.origin : "",
        room: q.get("room") || store.get("browserRoom", "101"),
        hotelCode: q.get("hotel") || store.get("browserHotel", ""),
        deviceId: id,
        versionName: "web",
        versionCode: 0,
        model: navigator.userAgent.slice(0, 60),
        isDeviceOwner: false,
        ip: "",
        standalone: q.get("standalone") === "1",
        // browser test of a TV that is its own server
        brand: q.get("brand") || store.get("browserBrand", "")
      };
    }
    let cfg = loadConfig();
    const BRAND = cfg.brand === "rangs" ? "rangs" : "atithi";
    const SIGNAGE_APP = cfg.brand === "signage";
    const APP_NAME = cfg.appName || (BRAND === "rangs" ? "Rangs Hotel TV" : "Atithi TV");
    const PKG = cfg.packageName || (BRAND === "rangs" ? "com.rangs.hotelmode" : "com.atithitv.launcher");
    try {
      document.documentElement.classList.add("brand-" + BRAND);
      document.title = APP_NAME;
    } catch (e) {
    }
    const apiBase = () => (cfg.serverUrl || "").replace(/\/+$/, "");
    const T = {
      bn: {
        welcome: "\u09B8\u09CD\u09AC\u09BE\u0997\u09A4\u09AE",
        guestDefault: "\u09B8\u09AE\u09CD\u09AE\u09BE\u09A8\u09BF\u09A4 \u0985\u09A4\u09BF\u09A5\u09BF",
        room: "\u09B0\u09C1\u09AE",
        wifi: "Wi-Fi",
        password: "\u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1",
        checkout: "\u099A\u09C7\u0995-\u0986\u0989\u099F",
        liveTv: "\u09B2\u09BE\u0987\u09AD \u099F\u09BF\u09AD\u09BF",
        roomService: "\u09B0\u09C1\u09AE \u09B8\u09BE\u09B0\u09CD\u09AD\u09BF\u09B8",
        services: "\u09B9\u09CB\u099F\u09C7\u09B2 \u09B8\u09C7\u09AC\u09BE",
        nearby: "\u0986\u09B6\u09AA\u09BE\u09B6\u09C7 \u0998\u09C1\u09B0\u09C1\u09A8",
        language: "English",
        settings: "\u09B8\u09C7\u099F\u09BF\u0982\u09B8",
        back: "Back \u099A\u09BE\u09AA\u09B2\u09C7 \u09AB\u09BF\u09B0\u09C7 \u09AF\u09BE\u09AC\u09C7\u09A8",
        notice: "\u09A8\u09CB\u099F\u09BF\u09B6",
        ok: "\u09A0\u09BF\u0995 \u0986\u099B\u09C7",
        cart: "\u0986\u09AA\u09A8\u09BE\u09B0 \u0985\u09B0\u09CD\u09A1\u09BE\u09B0",
        total: "\u09AE\u09CB\u099F",
        send: "\u0985\u09B0\u09CD\u09A1\u09BE\u09B0 \u09AA\u09BE\u09A0\u09BE\u09A8",
        emptyCart: "\u0996\u09BE\u09AC\u09BE\u09B0 \u09AC\u09C7\u099B\u09C7 + \u099A\u09BE\u09AA\u09C1\u09A8",
        myOrders: "\u0986\u0997\u09C7\u09B0 \u0985\u09B0\u09CD\u09A1\u09BE\u09B0",
        noOrders: "\u098F\u0996\u09A8\u09CB \u0995\u09CB\u09A8\u09CB \u0985\u09B0\u09CD\u09A1\u09BE\u09B0 \u09A8\u09C7\u0987",
        unavailable: "\u098F\u0996\u09A8 \u09AA\u09BE\u0993\u09AF\u09BC\u09BE \u09AF\u09BE\u099A\u09CD\u099B\u09C7 \u09A8\u09BE",
        sent: "\u0985\u09B0\u09CD\u09A1\u09BE\u09B0 \u09AA\u09BE\u09A0\u09BE\u09A8\u09CB \u09B9\u09AF\u09BC\u09C7\u099B\u09C7",
        queued: "\u09B8\u0982\u09AF\u09CB\u0997 \u09A8\u09C7\u0987 \u2014 \u09B8\u0982\u09AF\u09CB\u0997 \u09AB\u09BF\u09B0\u09B2\u09C7 \u0985\u09B0\u09CD\u09A1\u09BE\u09B0 \u09A8\u09BF\u099C\u09C7 \u099A\u09B2\u09C7 \u09AF\u09BE\u09AC\u09C7",
        st_new: "\u09A8\u09A4\u09C1\u09A8",
        st_preparing: "\u09A4\u09C8\u09B0\u09BF \u09B9\u099A\u09CD\u099B\u09C7",
        st_delivered: "\u09AA\u09CC\u0981\u099B\u09BE\u09A8\u09CB \u09B9\u09AF\u09BC\u09C7\u099B\u09C7",
        st_cancelled: "\u09AC\u09BE\u09A4\u09BF\u09B2",
        st_pending: "\u09AA\u09BE\u09A0\u09BE\u09A8\u09CB\u09B0 \u0985\u09AA\u09C7\u0995\u09CD\u09B7\u09BE\u09AF\u09BC",
        reception: "\u09B0\u09BF\u09B8\u09C7\u09AA\u09B6\u09A8",
        distance: "\u09A6\u09C2\u09B0\u09A4\u09CD\u09AC",
        noApp: "\u098F\u0987 \u099F\u09BF\u09AD\u09BF\u09A4\u09C7 \u0985\u09CD\u09AF\u09BE\u09AA\u099F\u09BF \u09AA\u09BE\u0993\u09AF\u09BC\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF",
        pinTitle: "\u099F\u09BF\u09AD\u09BF-\u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8",
        pinHint: "\u09EA \u0985\u0999\u09CD\u0995\u09C7\u09B0 \u09AA\u09BF\u09A8 \u09A6\u09BF\u09A8",
        pinWrong: "\u09AA\u09BF\u09A8 \u09AD\u09C1\u09B2 \u2014 \u0986\u09B0 {n} \u09AC\u09BE\u09B0 \u099A\u09C7\u09B7\u09CD\u099F\u09BE \u0995\u09B0\u09BE \u09AF\u09BE\u09AC\u09C7",
        pinLocked: "\u09EB \u09AC\u09BE\u09B0 \u09AD\u09C1\u09B2 \u09B9\u09AF\u09BC\u09C7\u099B\u09C7\u0964 {m} \u09AE\u09BF\u09A8\u09BF\u099F \u09AA\u09B0\u09C7 \u0986\u09AC\u09BE\u09B0 \u099A\u09C7\u09B7\u09CD\u099F\u09BE \u0995\u09B0\u09C1\u09A8",
        channels: "\u099A\u09CD\u09AF\u09BE\u09A8\u09C7\u09B2",
        noChannels: "\u0995\u09CB\u09A8\u09CB \u099A\u09CD\u09AF\u09BE\u09A8\u09C7\u09B2 \u09AF\u09CB\u0997 \u0995\u09B0\u09BE \u09B9\u09AF\u09BC\u09A8\u09BF",
        chooseInput: "\u0987\u09A8\u09AA\u09C1\u099F \u09AC\u09BE\u099B\u09C1\u09A8",
        tvChannels: "\u099F\u09BF\u09AD\u09BF \u099A\u09CD\u09AF\u09BE\u09A8\u09C7\u09B2",
        sourceMenu: "\u099F\u09BF\u09AD\u09BF\u09B0 Source \u09AE\u09C7\u09A8\u09C1",
        moreInputs: "\u0986\u09B0\u0993 \u0987\u09A8\u09AA\u09C1\u099F (HDMI, AV)",
        inputHint: "\u09A1\u09BF\u09B6 \u09AC\u09BE \u09B8\u09C7\u099F-\u099F\u09AA \u09AC\u0995\u09CD\u09B8 \u09B8\u09BE\u09A7\u09BE\u09B0\u09A3\u09A4 HDMI-\u09A4\u09C7 \u09A5\u09BE\u0995\u09C7",
        noInputs: "\u098F\u0987 \u099F\u09BF\u09AD\u09BF \u0987\u09A8\u09AA\u09C1\u099F\u09C7\u09B0 \u09A4\u09BE\u09B2\u09BF\u0995\u09BE \u09A6\u09C7\u09AF\u09BC \u09A8\u09BE \u2014 Source \u09AE\u09C7\u09A8\u09C1 \u09A5\u09C7\u0995\u09C7 \u09AC\u09BE\u099B\u09C1\u09A8",
        oldApp: "\u099F\u09BF\u09AD\u09BF\u09B0 \u0985\u09CD\u09AF\u09BE\u09AA \u09AA\u09C1\u09B0\u09A8\u09CB (\u09E8.\u09E7.\u09E6-\u098F\u09B0 \u0986\u0997\u09C7\u09B0) \u2014 \u09A8\u09A4\u09C1\u09A8 APK \u0987\u09A8\u09B8\u09CD\u099F\u09B2 \u0995\u09B0\u09B2\u09C7 \u09B8\u09AC \u0987\u09A8\u09AA\u09C1\u099F \u09A6\u09C7\u0996\u09BE\u09AC\u09C7",
        clearItem: "\u09AC\u09BE\u09A6",
        cast: "\u09AB\u09CB\u09A8 \u09A5\u09C7\u0995\u09C7 \u099F\u09BF\u09AD\u09BF\u09A4\u09C7",
        myBill: "\u0986\u09AE\u09BE\u09B0 \u09AC\u09BF\u09B2",
        total2: "\u09AE\u09CB\u099F \u09AC\u09BF\u09B2",
        billNoL: "\u09B0\u09C1\u09AE \u09B8\u09BE\u09B0\u09CD\u09AD\u09BF\u09B8 \xB7 \u09AC\u09BF\u09B2 \u09A8\u0982",
        orderL: "\u09B0\u09C1\u09AE \u09B8\u09BE\u09B0\u09CD\u09AD\u09BF\u09B8 \xB7 \u0985\u09B0\u09CD\u09A1\u09BE\u09B0 (\u098F\u0996\u09A8\u09CB \u09AA\u09CC\u0981\u099B\u09BE\u09AF\u09BC\u09A8\u09BF)",
        paidL: "\u09AA\u09B0\u09BF\u09B6\u09CB\u09A7\u09BF\u09A4 (\u0985\u0997\u09CD\u09B0\u09BF\u09AE/\u0986\u0982\u09B6\u09BF\u0995)",
        dueL: "\u098F\u0996\u09A8 \u09AA\u09BE\u0993\u09A8\u09BE",
        billNote: "\u099A\u09C7\u0995-\u0986\u0989\u099F\u09C7\u09B0 \u09B8\u09AE\u09AF\u09BC \u09B0\u09BF\u09B8\u09C7\u09AA\u09B6\u09A8\u09C7 \u09AA\u09B0\u09BF\u09B6\u09CB\u09A7 \u0995\u09B0\u09C1\u09A8\u0964 \u09B0\u09C1\u09AE \u09B8\u09BE\u09B0\u09CD\u09AD\u09BF\u09B8\u09C7\u09B0 \u0985\u09B0\u09CD\u09A1\u09BE\u09B0 \u09B8\u09BE\u09A5\u09C7 \u09B8\u09BE\u09A5\u09C7 \u09AC\u09BF\u09B2\u09C7 \u09AF\u09CB\u0997 \u09B9\u09AF\u09BC\u0964",
        noBill: "\u099A\u09C7\u0995-\u0987\u09A8\u09C7\u09B0 \u09AA\u09B0 \u098F\u0996\u09BE\u09A8\u09C7 \u0986\u09AA\u09A8\u09BE\u09B0 \u09AC\u09BF\u09B2 \u09A6\u09C7\u0996\u09BE\u09AC\u09C7",
        emptyBill: "\u098F\u0996\u09A8\u09CB \u0995\u09CB\u09A8\u09CB \u0996\u09B0\u099A \u09A8\u09C7\u0987",
        billOnPhone: "\u09AB\u09CB\u09A8\u09C7 \u09AC\u09BF\u09B2 \u09A6\u09C7\u0996\u09A4\u09C7 \u09B8\u09CD\u0995\u09CD\u09AF\u09BE\u09A8 \u0995\u09B0\u09C1\u09A8",
        orderOnPhone: "\u09AB\u09CB\u09A8 \u09A5\u09C7\u0995\u09C7 \u0985\u09B0\u09CD\u09A1\u09BE\u09B0 \u09A6\u09BF\u09A4\u09C7 \u09B8\u09CD\u0995\u09CD\u09AF\u09BE\u09A8 \u0995\u09B0\u09C1\u09A8",
        scanWifi: "\u09B8\u09CD\u0995\u09CD\u09AF\u09BE\u09A8 \u0995\u09B0\u09C7 Wi-Fi-\u09A4\u09C7 \u09AF\u09C1\u0995\u09CD\u09A4 \u09B9\u09CB\u09A8",
        scanMenu: "\u09AB\u09CB\u09A8\u09C7 \u09AE\u09C7\u09A8\u09C1 \u0993 \u09AC\u09BF\u09B2",
        scanMenuSub: "\u09B8\u09CD\u0995\u09CD\u09AF\u09BE\u09A8 \u0995\u09B0\u09C7 \u0985\u09B0\u09CD\u09A1\u09BE\u09B0 \u09A6\u09BF\u09A8",
        offerToday: "\u0986\u099C\u0995\u09C7\u09B0 \u0985\u09AB\u09BE\u09B0",
        joinWifi: "Wi-Fi-\u09A4\u09C7 \u09AF\u09C1\u0995\u09CD\u09A4 \u09B9\u09CB\u09A8",
        ordersOff: "\u09B0\u09C1\u09AE \u09B8\u09BE\u09B0\u09CD\u09AD\u09BF\u09B8 \u0985\u09B0\u09CD\u09A1\u09BE\u09B0 \u098F\u0996\u09A8 \u09AC\u09A8\u09CD\u09A7 \u2014 \u09B0\u09BF\u09B8\u09C7\u09AA\u09B6\u09A8\u09C7 \u09AB\u09CB\u09A8 \u0995\u09B0\u09C1\u09A8",
        castTitle: "\u09AB\u09CB\u09A8\u09C7\u09B0 \u09AD\u09BF\u09A1\u09BF\u0993 \u099F\u09BF\u09AD\u09BF\u09A4\u09C7 \u09A6\u09C7\u0996\u09C1\u09A8",
        castName: "\u098F\u0987 \u099F\u09BF\u09AD\u09BF\u09B0 \u09A8\u09BE\u09AE",
        castApps: "\u09B8\u09CD\u0995\u09CD\u09B0\u09BF\u09A8 \u09AE\u09BF\u09B0\u09B0 \u0985\u09CD\u09AF\u09BE\u09AA",
        castSteps: ["\u09AB\u09CB\u09A8 \u0986\u09B0 \u099F\u09BF\u09AD\u09BF \u098F\u0995\u0987 Wi-Fi-\u09A4\u09C7 \u09AF\u09C1\u0995\u09CD\u09A4 \u0995\u09B0\u09C1\u09A8 (\u09AA\u09BE\u09B6\u09C7\u09B0 QR \u0995\u09CB\u09A1 \u09B8\u09CD\u0995\u09CD\u09AF\u09BE\u09A8 \u0995\u09B0\u09C1\u09A8)", "YouTube, Chrome \u09AC\u09BE \u0985\u09A8\u09CD\u09AF \u0985\u09CD\u09AF\u09BE\u09AA\u09C7 Cast \u0986\u0987\u0995\u09A8 \u099A\u09BE\u09AA\u09C1\u09A8", "\u09A4\u09BE\u09B2\u09BF\u0995\u09BE \u09A5\u09C7\u0995\u09C7 \u098F\u0987 \u099F\u09BF\u09AD\u09BF\u09B0 \u09A8\u09BE\u09AE \u09AC\u09BE\u099B\u09C1\u09A8 \u2014 \u09AD\u09BF\u09A1\u09BF\u0993 \u099F\u09BF\u09AD\u09BF\u09A4\u09C7 \u099A\u09B2\u09AC\u09C7"],
        mirrorSteps: ["\u09AB\u09CB\u09A8 \u0986\u09B0 \u099F\u09BF\u09AD\u09BF \u098F\u0995\u0987 Wi-Fi-\u09A4\u09C7 \u09AF\u09C1\u0995\u09CD\u09A4 \u0995\u09B0\u09C1\u09A8 (\u09AA\u09BE\u09B6\u09C7\u09B0 QR \u0995\u09CB\u09A1 \u09B8\u09CD\u0995\u09CD\u09AF\u09BE\u09A8 \u0995\u09B0\u09C1\u09A8)", "\u09A8\u09BF\u099A\u09C7\u09B0 \u09B8\u09CD\u0995\u09CD\u09B0\u09BF\u09A8 \u09AE\u09BF\u09B0\u09B0 \u0985\u09CD\u09AF\u09BE\u09AA\u099F\u09BF \u0996\u09C1\u09B2\u09C1\u09A8", "\u09AB\u09CB\u09A8\u09C7 Screen Mirroring / Smart View / Cast \u099A\u09BE\u09B2\u09C1 \u0995\u09B0\u09C7 \u098F\u0987 \u099F\u09BF\u09AD\u09BF\u09B0 \u09A8\u09BE\u09AE \u09AC\u09BE\u099B\u09C1\u09A8"],
        castPrivacy: "\u099F\u09BF\u09AD\u09BF\u09A4\u09C7 \u0986\u09AA\u09A8\u09BE\u09B0 \u0995\u09CB\u09A8\u09CB \u0985\u09CD\u09AF\u09BE\u0995\u09BE\u0989\u09A8\u09CD\u099F \u09AC\u09BE \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09A6\u09BF\u09A4\u09C7 \u09B9\u09AF\u09BC \u09A8\u09BE\u0964",
        requests: "\u09B8\u09C7\u09AC\u09BE \u0985\u09A8\u09C1\u09B0\u09CB\u09A7",
        rqTitle: "\u09B8\u09C7\u09AC\u09BE \u0985\u09A8\u09C1\u09B0\u09CB\u09A7",
        rqSub: "\u09AF\u09BE \u09A6\u09B0\u0995\u09BE\u09B0 \u09AC\u09BE\u099B\u09C1\u09A8 \u2014 \u09B9\u09BE\u0989\u09B8\u0995\u09BF\u09AA\u09BF\u0982 \u0986\u09AA\u09A8\u09BE\u09B0 \u09B0\u09C1\u09AE\u09C7 \u0986\u09B8\u09AC\u09C7",
        myRequests: "\u0986\u09AA\u09A8\u09BE\u09B0 \u0985\u09A8\u09C1\u09B0\u09CB\u09A7",
        noRequests: "\u098F\u0996\u09A8\u09CB \u0995\u09CB\u09A8\u09CB \u0985\u09A8\u09C1\u09B0\u09CB\u09A7 \u09A8\u09C7\u0987",
        rq_new: "\u09AA\u09BE\u09A0\u09BE\u09A8\u09CB \u09B9\u09AF\u09BC\u09C7\u099B\u09C7",
        rq_taken: "\u0986\u09B8\u099B\u09C7",
        rq_done: "\u09B8\u09AE\u09CD\u09AA\u09A8\u09CD\u09A8",
        rq_cancelled: "\u09AC\u09BE\u09A4\u09BF\u09B2",
        rqSent: "\u2714 \u0985\u09A8\u09C1\u09B0\u09CB\u09A7 \u09AA\u09BE\u09A0\u09BE\u09A8\u09CB \u09B9\u09AF\u09BC\u09C7\u099B\u09C7 \u2014 \u09B9\u09BE\u0989\u09B8\u0995\u09BF\u09AA\u09BF\u0982 \u09B6\u09C0\u0998\u09CD\u09B0\u0987 \u0986\u09B8\u099B\u09C7",
        rqHint: "OK = \u09AA\u09BE\u09A0\u09BE\u09A8 \xB7 \u25C0 BACK = \u09AB\u09BF\u09B0\u09C7 \u09AF\u09BE\u09A8 \xB7 \u201C\u09AA\u09BE\u09A0\u09BE\u09A8\u09CB \u09B9\u09AF\u09BC\u09C7\u099B\u09C7\u201D \u0985\u09A8\u09C1\u09B0\u09CB\u09A7\u09C7 OK \u099A\u09BE\u09AA\u09B2\u09C7 \u09AC\u09BE\u09A4\u09BF\u09B2 \u0995\u09B0\u09BE \u09AF\u09BE\u09AF\u09BC",
        howMany: "\u0995\u09AF\u09BC\u099F\u09BF \u09B2\u09BE\u0997\u09AC\u09C7?",
        whichOne: "\u0995\u09CB\u09A8\u099F\u09BF \u09B2\u09BE\u0997\u09AC\u09C7?",
        wakeTime: "\u0995\u0996\u09A8 \u09AB\u09CB\u09A8 \u0995\u09B0\u09C7 \u09A1\u09BE\u0995\u09AC?",
        dndOn: "\u25CF \u099A\u09BE\u09B2\u09C1",
        rqCancelQ: "\u098F\u0987 \u0985\u09A8\u09C1\u09B0\u09CB\u09A7 \u09AC\u09BE\u09A4\u09BF\u09B2 \u0995\u09B0\u09AC\u09C7\u09A8?",
        rqYesCancel: "\u09B9\u09CD\u09AF\u09BE\u0981, \u09AC\u09BE\u09A4\u09BF\u09B2",
        rqNo: "\u09A8\u09BE",
        rqCancelled: "\u0985\u09A8\u09C1\u09B0\u09CB\u09A7 \u09AC\u09BE\u09A4\u09BF\u09B2 \u09B9\u09AF\u09BC\u09C7\u099B\u09C7",
        rqFail: "\u09AA\u09BE\u09A0\u09BE\u09A8\u09CB \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF \u2014 \u09B0\u09BF\u09B8\u09C7\u09AA\u09B6\u09A8\u09C7 \u09AB\u09CB\u09A8 \u0995\u09B0\u09C1\u09A8",
        rqBy: "{n} \u09A8\u09BF\u09AF\u09BC\u09C7\u099B\u09C7\u09A8",
        rqAt: "{t}-\u098F",
        dndSet: "\u{1F6AB} \u09AC\u09BF\u09B0\u0995\u09CD\u09A4 \u0995\u09B0\u09AC\u09C7\u09A8 \u09A8\u09BE \u2014 \u099A\u09BE\u09B2\u09C1",
        dndUnset: "\u09AC\u09BF\u09B0\u0995\u09CD\u09A4 \u0995\u09B0\u09AC\u09C7\u09A8 \u09A8\u09BE \u2014 \u09AC\u09A8\u09CD\u09A7",
        anyKey: "\u09AF\u09C7\u0995\u09CB\u09A8\u09CB \u09AC\u09CB\u09A4\u09BE\u09AE \u099A\u09BE\u09AA\u09C1\u09A8",
        inputOn: "\u099A\u09BE\u09B2\u09C1 \u0986\u099B\u09C7",
        rHelpT: "\u09B0\u09BF\u09AE\u09CB\u099F \u09A6\u09BF\u09AF\u09BC\u09C7 \u099A\u09BE\u09B2\u09BE\u09A8",
        rHelp: "\u25B2 \u25BC \u09A6\u09BF\u09AF\u09BC\u09C7 \u09AC\u09BE\u09AE \u09AA\u09BE\u09B6\u09C7\u09B0 \u09AE\u09C7\u09A8\u09C1 \u09A5\u09C7\u0995\u09C7 \u09AC\u09BE\u099B\u09C1\u09A8, \u09A4\u09BE\u09B0\u09AA\u09B0 OK \u099A\u09BE\u09AA\u09C1\u09A8\u0964 \u09AF\u09C7\u0995\u09CB\u09A8\u09CB \u09B8\u09AE\u09AF\u09BC Home \u099A\u09BE\u09AA\u09B2\u09C7 \u098F\u0987 \u09AA\u09BE\u09A4\u09BE\u09AF\u09BC \u09AB\u09BF\u09B0\u09AC\u09C7\u09A8\u0964",
        rCall: "\u09B0\u09BF\u09B8\u09C7\u09AA\u09B6\u09A8",
        rowWatch: "\u09AC\u09BF\u09A8\u09CB\u09A6\u09A8",
        rowStay: "\u0986\u09AA\u09A8\u09BE\u09B0 \u09A5\u09BE\u0995\u09BE",
        offers: "\u0985\u09AB\u09BE\u09B0",
        noMedia: "\u098F\u0987 \u09B8\u09CD\u0995\u09CD\u09B0\u09BF\u09A8\u09C7\u09B0 \u099C\u09A8\u09CD\u09AF \u098F\u0996\u09A8\u09CB \u0995\u09CB\u09A8\u09CB \u099B\u09AC\u09BF \u09AC\u09BE \u09AD\u09BF\u09A1\u09BF\u0993 \u09AF\u09CB\u0997 \u0995\u09B0\u09BE \u09B9\u09AF\u09BC\u09A8\u09BF \u2014 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AA\u09CD\u09AF\u09BE\u09A8\u09C7\u09B2 \u2192 \u09B8\u09BE\u0987\u09A8\u09C7\u099C",
        gateT: "\u0995\u09A8\u09CD\u099F\u09C7\u09A8\u09CD\u099F \u09B2\u09CB\u09A1 \u09B9\u099A\u09CD\u099B\u09C7\u2026",
        gateS: "\u09AA\u09CD\u09B0\u09A5\u09AE\u09AC\u09BE\u09B0 \u099B\u09AC\u09BF \u0993 \u09AD\u09BF\u09A1\u09BF\u0993 \u098F\u0987 \u09B8\u09CD\u0995\u09CD\u09B0\u09BF\u09A8\u09C7 \u09B0\u09BE\u0996\u09BE \u09B9\u099A\u09CD\u099B\u09C7\u0964 \u09B6\u09C7\u09B7 \u09B9\u09B2\u09C7 \u09A8\u09BF\u099C\u09C7 \u09A5\u09C7\u0995\u09C7\u0987 \u099A\u09BE\u09B2\u09C1 \u09B9\u09AC\u09C7, \u0986\u09B0 \u09AA\u09B0\u09C7 \u09A8\u09C7\u099F \u09A8\u09BE \u09A5\u09BE\u0995\u09B2\u09C7\u0993 \u099A\u09B2\u09AC\u09C7\u0964",
        gateF: "\u09AB\u09BE\u0987\u09B2",
        gateMb: "\u09A8\u09BE\u09AE\u09BE\u09A8\u09CB \u09B9\u09AF\u09BC\u09C7\u099B\u09C7",
        usbFound: "\u09AA\u09C7\u09A8\u09A1\u09CD\u09B0\u09BE\u0987\u09AD\u09C7 \u0995\u09A8\u09CD\u099F\u09C7\u09A8\u09CD\u099F \u09AA\u09BE\u0993\u09AF\u09BC\u09BE \u0997\u09C7\u099B\u09C7",
        usbWill: "{n} \u09B8\u09C7\u0995\u09C7\u09A8\u09CD\u09A1 \u09AA\u09B0 \u09AA\u09C7\u09A8\u09A1\u09CD\u09B0\u09BE\u0987\u09AD \u09A5\u09C7\u0995\u09C7 \u099A\u09BE\u09B2\u09BE\u09A8\u09CB \u09B9\u09AC\u09C7",
        usbCancel: "\u09AC\u09BE\u09A4\u09BF\u09B2 \u0995\u09B0\u09A4\u09C7 Back \u099A\u09BE\u09AA\u09C1\u09A8",
        usbCopy: "\u09AA\u09C7\u09A8\u09A1\u09CD\u09B0\u09BE\u0987\u09AD \u09A5\u09C7\u0995\u09C7 \u0995\u09AA\u09BF \u09B9\u099A\u09CD\u099B\u09C7\u2026",
        usbCopyS: "\u09B6\u09C7\u09B7 \u09B9\u09B2\u09C7 \u09A8\u09BF\u099C\u09C7 \u09A5\u09C7\u0995\u09C7\u0987 \u099A\u09BE\u09B2\u09C1 \u09B9\u09AC\u09C7\u0964 \u09AA\u09C7\u09A8\u09A1\u09CD\u09B0\u09BE\u0987\u09AD \u0996\u09C1\u09B2\u09C7 \u09AB\u09C7\u09B2\u09AC\u09C7\u09A8 \u09A8\u09BE\u0964",
        usbErr: "\u09AA\u09C7\u09A8\u09A1\u09CD\u09B0\u09BE\u0987\u09AD \u09A5\u09C7\u0995\u09C7 \u0995\u09AA\u09BF \u0995\u09B0\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF",
        usbSpace: "\u099F\u09BF\u09AD\u09BF\u09A4\u09C7 \u09AF\u09A5\u09C7\u09B7\u09CD\u099F \u099C\u09BE\u09AF\u09BC\u0997\u09BE \u09A8\u09C7\u0987",
        usbPerm: "\u09AA\u09C7\u09A8\u09A1\u09CD\u09B0\u09BE\u0987\u09AD \u09AA\u09A1\u09BC\u09BE\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09A6\u09BF\u09A8",
        usbPermS: '\u0996\u09CB\u09B2\u09BE \u09AA\u09BE\u09A4\u09BE\u09AF\u09BC Atithi Signage-\u0995\u09C7 "All files access" / "\u09B8\u09AC \u09AB\u09BE\u0987\u09B2\u09C7\u09B0 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF" \u09A6\u09BF\u09A8, \u09A4\u09BE\u09B0\u09AA\u09B0 Back \u099A\u09BE\u09AA\u09C1\u09A8\u0964',
        noDemo: "\u09A1\u09C7\u09AE\u09CB \u09AD\u09BF\u09A1\u09BF\u0993 \u09AF\u09CB\u0997 \u0995\u09B0\u09BE \u09B9\u09AF\u09BC\u09A8\u09BF \u2014 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AA\u09CD\u09AF\u09BE\u09A8\u09C7\u09B2 \u2192 \u09B6\u09CB\u09B0\u09C1\u09AE",
        mediaFail: "\u099B\u09AC\u09BF\u099F\u09BE \u098F\u0987 \u099F\u09BF\u09AD\u09BF\u09A4\u09C7 \u09A6\u09C7\u0996\u09BE\u09A8\u09CB \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF (\u0996\u09C1\u09AC \u09AC\u09A1\u09BC \u09AC\u09BE \u09A8\u09C7\u099F \u09A8\u09C7\u0987) \u2014 \u098F\u09A1\u09AE\u09BF\u09A8 \u09AA\u09CD\u09AF\u09BE\u09A8\u09C7\u09B2 \u09A5\u09C7\u0995\u09C7 \u0986\u09AC\u09BE\u09B0 \u0986\u09AA\u09B2\u09CB\u09A1 \u0995\u09B0\u09C1\u09A8, \u09E7\u09EF\u09E8\u09E6\xD7\u09E7\u09E6\u09EE\u09E6 \u09AE\u09BE\u09AA\u09C7",
        srHint: "\u09B0\u09BF\u09AE\u09CB\u099F\u09C7\u09B0 \u09AF\u09C7\u0995\u09CB\u09A8\u09CB \u09AC\u09CB\u09A4\u09BE\u09AE \u099A\u09BE\u09AA\u09C1\u09A8 \u2014 \u099F\u09BF\u09AD\u09BF\u099F\u09BF \u09A8\u09BF\u099C\u09C7 \u099A\u09BE\u09B2\u09BF\u09AF\u09BC\u09C7 \u09A6\u09C7\u0996\u09C1\u09A8",
        srExplore: "\u099F\u09BF\u09AD\u09BF\u09B0 \u09AB\u09BF\u099A\u09BE\u09B0 \u0998\u09C1\u09B0\u09C7 \u09A6\u09C7\u0996\u09C1\u09A8",
        srBack: "\u09A1\u09C7\u09AE\u09CB\u09A4\u09C7 \u09AB\u09BF\u09B0\u09C1\u09A8",
        srOff: "\u099B\u09BE\u09A1\u09BC",
        srEmi: "\u0995\u09BF\u09B8\u09CD\u09A4\u09BF"
      },
      en: {
        welcome: "Welcome",
        guestDefault: "Valued Guest",
        room: "Room",
        wifi: "Wi-Fi",
        password: "Password",
        checkout: "Check-out",
        liveTv: "Live TV",
        roomService: "Room Service",
        services: "Hotel Services",
        nearby: "Explore Nearby",
        language: "\u09AC\u09BE\u0982\u09B2\u09BE",
        settings: "Settings",
        back: "Press Back to return",
        notice: "Notice",
        ok: "OK",
        cart: "Your order",
        total: "Total",
        send: "Place order",
        emptyCart: "Pick a dish and press +",
        myOrders: "Earlier orders",
        noOrders: "No orders yet",
        unavailable: "Not available now",
        sent: "Order sent",
        queued: "Offline \u2014 the order will be sent when the connection returns",
        st_new: "New",
        st_preparing: "Preparing",
        st_delivered: "Delivered",
        st_cancelled: "Cancelled",
        st_pending: "Waiting to send",
        reception: "Reception",
        distance: "Distance",
        noApp: "This app is not installed on the TV",
        pinTitle: "TV admin",
        pinHint: "Enter the 4-digit PIN",
        pinWrong: "Wrong PIN \u2014 {n} tries left",
        pinLocked: "Locked after 5 wrong tries. Try again in {m} min",
        channels: "Channels",
        noChannels: "No channels added",
        chooseInput: "Choose input",
        tvChannels: "TV channels",
        sourceMenu: "TV Source menu",
        moreInputs: "More inputs (HDMI, AV)",
        inputHint: "Satellite / set-top boxes are usually on HDMI",
        noInputs: "This TV does not list its inputs \u2014 pick one in the Source menu",
        oldApp: "The TV app is older than 2.1.0 \u2014 install the new APK to list every input",
        clearItem: "Remove",
        cast: "Cast to TV",
        myBill: "My bill",
        total2: "Total",
        billNoL: "Room service \xB7 Bill",
        orderL: "Room service \xB7 Order (not delivered yet)",
        paidL: "Paid (advance/part)",
        dueL: "Balance due",
        billNote: "Please pay at reception when you check out. Room-service orders are added straight away.",
        noBill: "Your bill appears here after check-in",
        emptyBill: "Nothing charged yet",
        billOnPhone: "Scan to see the bill on your phone",
        orderOnPhone: "Scan to order from your phone",
        scanWifi: "Scan to join the Wi-Fi",
        scanMenu: "Menu & bill on your phone",
        scanMenuSub: "Scan to order",
        offerToday: "Today's offer",
        joinWifi: "Join the Wi-Fi",
        ordersOff: "Room-service orders are off right now \u2014 please call reception",
        castTitle: "Watch your phone on the TV",
        castName: "This TV is called",
        castApps: "Screen-mirroring apps",
        castSteps: ["Join the same Wi-Fi as the TV (scan the QR code)", "Tap the Cast icon in YouTube, Chrome or another app", "Pick this TV from the list \u2014 the video plays on the TV"],
        mirrorSteps: ["Join the same Wi-Fi as the TV (scan the QR code)", "Open the screen-mirroring app below", "On your phone turn on Screen Mirroring / Smart View / Cast and pick this TV"],
        castPrivacy: "No account or password is needed on the TV.",
        requests: "Room requests",
        rqTitle: "Room requests",
        rqSub: "Pick what you need \u2014 housekeeping will come to your room",
        myRequests: "Your requests",
        noRequests: "No requests yet",
        rq_new: "Sent",
        rq_taken: "On the way",
        rq_done: "Done",
        rq_cancelled: "Cancelled",
        rqSent: "\u2714 Request sent \u2014 housekeeping is on the way soon",
        rqHint: "OK = send \xB7 \u25C0 BACK = go back \xB7 OK on a \u201CSent\u201D request cancels it",
        howMany: "How many?",
        whichOne: "Which one?",
        wakeTime: "What time should we call?",
        dndOn: "\u25CF On",
        rqCancelQ: "Cancel this request?",
        rqYesCancel: "Yes, cancel",
        rqNo: "No",
        rqCancelled: "Request cancelled",
        rqFail: "Could not send \u2014 please call reception",
        rqBy: "{n} is on it",
        rqAt: "at {t}",
        dndSet: "\u{1F6AB} Do not disturb \u2014 on",
        dndUnset: "Do not disturb \u2014 off",
        anyKey: "Press any button",
        inputOn: "on",
        rHelpT: "Using the remote",
        rHelp: "Pick from the menu on the left with \u25B2 \u25BC, then press OK. Press Home at any time to come back here.",
        rCall: "Reception",
        rowWatch: "Watch",
        rowStay: "Your stay",
        offers: "Offers",
        noMedia: "No pictures or videos for this screen yet \u2014 admin panel \u2192 Signage",
        gateT: "Loading content\u2026",
        gateS: "Pictures and videos are being stored on this screen for the first time. It starts by itself when done, and then plays even without internet.",
        gateF: "files",
        gateMb: "downloaded",
        usbFound: "Content found on the pendrive",
        usbWill: "Playing from the pendrive in {n} s",
        usbCancel: "Press Back to cancel",
        usbCopy: "Copying from the pendrive\u2026",
        usbCopyS: "It starts by itself when done. Do not pull the pendrive out.",
        usbErr: "Could not copy from the pendrive",
        usbSpace: "Not enough space on the TV",
        usbPerm: "Allow reading the pendrive",
        usbPermS: 'On the page that opened, give Atithi Signage "All files access", then press Back.',
        noDemo: "No demo video yet \u2014 admin panel \u2192 Showroom",
        mediaFail: "This picture could not be shown on this TV (too large or no internet) \u2014 upload it again at 1920\xD71080",
        srHint: "Press any button on the remote to try this TV yourself",
        srExplore: "Explore this TV",
        srBack: "Back to the demo",
        srOff: "off",
        srEmi: "EMI"
      }
    };
    let lang = store.get("lang", "bn");
    const t = (k, vars) => {
      let s = T[lang] && T[lang][k] || T.bn[k] || k;
      if (vars) for (const v in vars) s = s.replace("{" + v + "}", vars[v]);
      return s;
    };
    const tr = (obj) => obj == null ? "" : typeof obj === "string" ? obj : obj[lang] || obj.bn || obj.en || "";
    const BN = "\u09E6\u09E7\u09E8\u09E9\u09EA\u09EB\u09EC\u09ED\u09EE\u09EF";
    const num = (n) => lang === "bn" ? String(n).replace(/\d/g, (d) => BN[d]) : String(n);
    const MONTHS = {
      bn: ["\u099C\u09BE\u09A8\u09C1\u09AF\u09BC\u09BE\u09B0\u09BF", "\u09AB\u09C7\u09AC\u09CD\u09B0\u09C1\u09AF\u09BC\u09BE\u09B0\u09BF", "\u09AE\u09BE\u09B0\u09CD\u099A", "\u098F\u09AA\u09CD\u09B0\u09BF\u09B2", "\u09AE\u09C7", "\u099C\u09C1\u09A8", "\u099C\u09C1\u09B2\u09BE\u0987", "\u0986\u0997\u09B8\u09CD\u099F", "\u09B8\u09C7\u09AA\u09CD\u099F\u09C7\u09AE\u09CD\u09AC\u09B0", "\u0985\u0995\u09CD\u099F\u09CB\u09AC\u09B0", "\u09A8\u09AD\u09C7\u09AE\u09CD\u09AC\u09B0", "\u09A1\u09BF\u09B8\u09C7\u09AE\u09CD\u09AC\u09B0"],
      en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
    };
    const MONTHS_S = {
      bn: ["\u099C\u09BE\u09A8\u09C1", "\u09AB\u09C7\u09AC\u09CD\u09B0\u09C1", "\u09AE\u09BE\u09B0\u09CD\u099A", "\u098F\u09AA\u09CD\u09B0\u09BF\u09B2", "\u09AE\u09C7", "\u099C\u09C1\u09A8", "\u099C\u09C1\u09B2\u09BE\u0987", "\u0986\u0997\u09B8\u09CD\u099F", "\u09B8\u09C7\u09AA\u09CD\u099F\u09C7", "\u0985\u0995\u09CD\u099F\u09CB", "\u09A8\u09AD\u09C7", "\u09A1\u09BF\u09B8\u09C7"],
      en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    };
    const WDAYS = {
      bn: ["\u09B0\u09AC\u09BF\u09AC\u09BE\u09B0", "\u09B8\u09CB\u09AE\u09AC\u09BE\u09B0", "\u09AE\u0999\u09CD\u0997\u09B2\u09AC\u09BE\u09B0", "\u09AC\u09C1\u09A7\u09AC\u09BE\u09B0", "\u09AC\u09C3\u09B9\u09B8\u09CD\u09AA\u09A4\u09BF\u09AC\u09BE\u09B0", "\u09B6\u09C1\u0995\u09CD\u09B0\u09AC\u09BE\u09B0", "\u09B6\u09A8\u09BF\u09AC\u09BE\u09B0"],
      en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
    };
    const LG = () => lang === "bn" ? "bn" : "en";
    const dayMonth = (ts, short) => {
      const d = bdDate(ts);
      return num(d.getDate()) + " " + (short ? MONTHS_S : MONTHS)[LG()][d.getMonth()];
    };
    const taka = (n) => "\u09F3 " + num(Number(n).toLocaleString("en-IN"));
    const esc2 = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
    const abs = (u) => !u ? "" : /^(https?:|data:)/.test(u) ? u : apiBase() + u;
    let state = store.get("state", null);
    let serverState = state;
    let serverOffset = 0;
    const now = () => Date.now() + serverOffset;
    const BD_MS = 6 * 36e5;
    const bdDate = (ts) => {
      const t2 = Number(ts);
      return new Date(t2 + BD_MS + new Date(t2).getTimezoneOffset() * 6e4);
    };
    let cart = {};
    let outbox = store.get("outbox", []);
    let dismissed = store.get("dismissed", []);
    const $ = (s, el = document) => el.querySelector(s);
    const homeEl = $("#home"), viewEl = $("#view"), popupEl = $("#popup");
    let viewName = null;
    let viewRender = null;
    function toast(msg, ms = 3500) {
      const el = $("#toast");
      el.textContent = msg;
      el.classList.remove("hidden");
      clearTimeout(toast.t);
      toast.t = setTimeout(() => el.classList.add("hidden"), ms);
    }
    const activeLayer = () => !popupEl.classList.contains("hidden") ? popupEl : !viewEl.classList.contains("hidden") ? viewEl : homeEl;
    const focusables = () => Array.from(activeLayer().querySelectorAll(".f")).filter((e) => !e.disabled && e.offsetParent !== null);
    let focused = null;
    function setFocus(el) {
      if (!el) return;
      if (focused) focused.classList.remove("focus");
      focused = el;
      el.classList.add("focus");
      if (document.activeElement && document.activeElement.tagName === "INPUT" && document.activeElement !== el) document.activeElement.blur();
      el.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
    function ensureFocus(preferSel) {
      const list = focusables();
      if (focused && list.includes(focused)) return;
      const pref = preferSel && activeLayer().querySelector(preferSel);
      setFocus(pref && list.includes(pref) ? pref : list[0]);
    }
    function move(dir) {
      const list = focusables();
      if (!focused || !list.includes(focused)) return ensureFocus();
      const a = focused.getBoundingClientRect();
      const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
      let best = null, bestScore = Infinity;
      for (const el of list) {
        if (el === focused) continue;
        const b = el.getBoundingClientRect();
        const bx = b.left + b.width / 2, by = b.top + b.height / 2;
        const dx = bx - ax, dy = by - ay;
        let primary, cross;
        if (dir === "left") {
          if (b.right > a.left + 2) continue;
          primary = -dx;
          cross = Math.abs(dy);
        } else if (dir === "right") {
          if (b.left < a.right - 2) continue;
          primary = dx;
          cross = Math.abs(dy);
        } else if (dir === "up") {
          if (b.bottom > a.top + 2) continue;
          primary = -dy;
          cross = Math.abs(dx);
        } else {
          if (b.top < a.bottom - 2) continue;
          primary = dy;
          cross = Math.abs(dx);
        }
        const score = primary + cross * 2.5;
        if (score < bestScore) {
          bestScore = score;
          best = el;
        }
      }
      if (best) setFocus(best);
    }
    const TILES = [
      { id: "livetv", ic: "\u{1F4FA}", k: "liveTv" },
      { id: "youtube", ic: "\u25B6\uFE0F", label: "YouTube" },
      { id: "netflix", ic: "\u{1F3AC}", label: "Netflix" },
      { id: "prime", ic: "\u{1F3A5}", label: "Prime Video" },
      { id: "cast", ic: "\u{1F4F2}", k: "cast" },
      { id: "roomservice", ic: "\u{1F37D}", k: "roomService" },
      { id: "requests", ic: "\u{1F64B}", k: "requests" },
      // not broom / receipt emoji: Unicode 11, missing on older Android
      { id: "bill", ic: "\u{1F4C3}", k: "myBill" },
      { id: "services", ic: "\u{1F6CE}", k: "services" },
      { id: "nearby", ic: "\u{1F5FA}", k: "nearby" },
      { id: "lang", ic: "\u{1F310}", k: "language" },
      { id: "settings", ic: "\u2699", k: "settings" }
    ];
    const APP_PKGS = {
      youtube: ["com.google.android.youtube.tv", "com.google.android.youtube.tvkids", "com.google.android.youtube"],
      netflix: ["com.netflix.ninja", "com.netflix.mediaclient"],
      prime: ["com.amazon.amazonvideo.livingroom", "com.amazon.avod.thirdpartyclient", "com.amazon.avod"]
    };
    const appMissing = (id) => !!(APP_PKGS[id] && A && A.isInstalled && !APP_PKGS[id].some((p) => A.isInstalled(p)));
    function launchApp(id) {
      for (const p of APP_PKGS[id]) if (A && A.launchApp(p)) return;
      toast(t("noApp"));
    }
    function homeTiles() {
      const c = state && state.content || {};
      return TILES.filter((x) => !appMissing(x.id) && (x.id !== "cast" || c.cast !== false) && (x.id !== "bill" || c.showBill !== false && state && state.guest) && (x.id !== "requests" || state && state.guest && state.service && state.service.on));
    }
    import_qrcode_generator.default.stringToBytes = import_qrcode_generator.default.stringToBytesFuncs["UTF-8"];
    const qrCache = {};
    function qrSvg(text) {
      if (!text) return "";
      if (qrCache[text]) return qrCache[text];
      try {
        const q = (0, import_qrcode_generator.default)(0, "M");
        q.addData(text);
        q.make();
        const n = q.getModuleCount();
        let d = "";
        for (let y = 0; y < n; y++) {
          for (let x = 0; x < n; x++) {
            if (!q.isDark(y, x)) continue;
            let w = 1;
            while (x + w < n && q.isDark(y, x + w)) w++;
            d += "M" + (x + 2) + " " + (y + 2) + "h" + w + "v1h-" + w + "z";
            x += w - 1;
          }
        }
        return qrCache[text] = `<svg class="qr" viewBox="0 0 ${n + 4} ${n + 4}" shape-rendering="crispEdges"><rect width="${n + 4}" height="${n + 4}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
      } catch (e) {
        return "";
      }
    }
    function wifiText(w) {
      const e = (v) => String(v || "").replace(/([\\;,:"])/g, "\\$1");
      return w.password ? `WIFI:T:WPA;S:${e(w.ssid)};P:${e(w.password)};;` : `WIFI:T:nopass;S:${e(w.ssid)};;`;
    }
    function qrCards() {
      const c = state && state.content || {};
      const q = c.qr || {};
      const out = [];
      if (q.wifi !== false && c.wifi && c.wifi.ssid) {
        out.push(`<div class="qrcard">${qrSvg(wifiText(c.wifi))}<div><div class="k">${t("scanWifi")}</div><div class="v">${esc2(c.wifi.ssid)}</div></div></div>`);
      }
      if (q.menu !== false && state && state.menuUrl) {
        out.push(`<div class="qrcard">${qrSvg(abs(state.menuUrl))}<div><div class="k">${t("scanMenu")}</div><div class="v">${t("scanMenuSub")}</div></div></div>`);
      }
      return out.length ? `<div class="qrs">${out.join("")}</div>` : "";
    }
    const promoList = () => (state && state.content && state.content.promos || []).filter((p) => p && (p.image || tr(p.title)));
    const promoCfg = () => Object.assign({ interval: 8, screensaver: 5, home: true }, state && state.content && state.content.promo || {});
    let promoIdx = 0, promoAt = Date.now();
    function slideHtml(p) {
      return `<div class="slide">${p.image ? `<img src="${esc2(abs(p.image))}" alt="">` : ""}
      ${tr(p.title) || tr(p.text) ? `<div class="cap"><div class="pt">${esc2(tr(p.title))}</div><div class="ps">${esc2(tr(p.text))}</div></div>` : ""}</div>`;
    }
    function showPromo() {
      const el = $("#promo");
      const list = promoList();
      if (!el || !list.length) return;
      promoIdx %= list.length;
      if (el.classList.contains("ry-promo")) {
        const p = list[promoIdx];
        const words = [tr(p.title), tr(p.text)].filter(Boolean).join(" \xB7 ");
        el.innerHTML = `<div class="ry-pill">${p.image ? `<span class="ry-pimg" style="background-image:url('${esc2(abs(p.image))}')"></span>` : `<span class="ry-pimg ry-pic">${RICON.roomservice}</span>`}
        <span class="ry-ptag">${esc2(t("offerToday"))}</span><span class="ry-ptext">${esc2(words)}</span></div>`;
        return;
      }
      el.innerHTML = slideHtml(list[promoIdx]) + (list.length > 1 ? `<div class="pdots">${list.map((_, i) => `<span class="${i === promoIdx ? "on" : ""}"></span>`).join("")}</div>` : "");
    }
    let lastKey = Date.now();
    const saverEl = () => $("#saver");
    const saverOn = () => !!saverEl() && !saverEl().classList.contains("hidden");
    function renderSaver() {
      const list = promoList();
      if (!list.length) return hideSaver();
      promoIdx %= list.length;
      const c = state && state.content || {};
      saverEl().innerHTML = slideHtml(list[promoIdx]) + `<div class="corner"><div class="tm">${fmtTime(now())}</div><div>${esc2(tr(c.hotelName))}</div></div>
      <div class="hint">${t("anyKey")}</div>`;
    }
    function hideSaver() {
      const el = saverEl();
      if (!el) return;
      el.classList.add("hidden");
      el.innerHTML = "";
      lastKey = Date.now();
    }
    function promoTick() {
      const list = promoList();
      const pc2 = promoCfg();
      if (saverOn() && !list.length) hideSaver();
      if (list.length && Date.now() - promoAt >= Math.max(3, Number(pc2.interval) || 8) * 1e3) {
        promoAt = Date.now();
        promoIdx = (promoIdx + 1) % list.length;
        if (saverOn()) renderSaver();
        else if (!viewName) showPromo();
      }
      const idleMin = Number(pc2.screensaver) || 0;
      if (list.length && idleMin > 0 && !saverOn() && !document.hidden && !viewName && !playing && popupEl.classList.contains("hidden") && Date.now() - lastKey >= idleMin * 6e4 && saverEl()) {
        renderSaver();
        saverEl().classList.remove("hidden");
      }
    }
    function fmtTime(ts) {
      const d = bdDate(ts);
      const h = d.getHours();
      return num(String((h + 11) % 12 + 1).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0") + (h < 12 ? " AM" : " PM"));
    }
    function fmtDate(ts, withTime) {
      const d = bdDate(ts);
      const s = WDAYS[LG()][d.getDay()] + (LG() === "bn" ? ", " : " ") + dayMonth(ts);
      return withTime ? s + ", " + fmtTime(ts) : s;
    }
    const NEW_THEMES = ["navy", "resort", "night", "maroon", "golden", "aurora", "ocean", "sand", "neon", "cinema", "garden", "business"];
    const THEMES2 = ["royal", "classic"].concat(NEW_THEMES);
    const THEME = () => {
      const v = (state && state.content || {}).tvTheme || "royal";
      return THEMES2.indexOf(v) >= 0 ? v : "royal";
    };
    const ROYAL = () => BRAND !== "rangs" && THEME() === "royal";
    function applyTheme() {
      try {
        const th = BRAND === "rangs" ? "" : THEME();
        THEMES2.forEach((x) => document.documentElement.classList.toggle("theme-" + x, x === th));
      } catch (e) {
      }
    }
    function dayPart(ts) {
      const h = bdDate(ts).getHours();
      if (LG() === "bn") return h < 4 ? "\u09B0\u09BE\u09A4" : h < 6 ? "\u09AD\u09CB\u09B0" : h < 12 ? "\u09B8\u0995\u09BE\u09B2" : h < 15 ? "\u09A6\u09C1\u09AA\u09C1\u09B0" : h < 18 ? "\u09AC\u09BF\u0995\u09C7\u09B2" : h < 20 ? "\u09B8\u09A8\u09CD\u09A7\u09CD\u09AF\u09BE" : "\u09B0\u09BE\u09A4";
      return h < 5 ? "Night" : h < 12 ? "Morning" : h < 17 ? "Afternoon" : h < 20 ? "Evening" : "Night";
    }
    const ORN = '<svg viewBox="0 0 120 20" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M0 10h48M72 10h48"/><path d="M60 2l8 8-8 8-8-8z"/><path d="M60 6l4 4-4 4-4-4z" fill="currentColor"/></svg>';
    const CORNER = '<svg viewBox="0 0 60 60" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M2 58V14C2 7 7 2 14 2h44"/><path d="M10 58V22c0-7 5-12 12-12h36"/><path d="M2 30c10 0 18-8 18-18"/><circle cx="20" cy="20" r="2.4" fill="currentColor"/></svg>';
    function royalHome(c, g, active, checkout) {
      const q = c.qr || {};
      const qrBox = (data, cap, side) => `<div class="ry-qr ry-qr-${side}"><div class="ry-qrbox">${qrSvg(data)}</div><div class="ry-qrcap">${esc2(cap)}</div></div>`;
      const wifiQr = q.wifi !== false && c.wifi && c.wifi.ssid ? qrBox(wifiText(c.wifi), t("joinWifi"), "l") : "";
      const menuQr = q.menu !== false && state && state.menuUrl ? qrBox(abs(state.menuUrl), t("scanMenu"), "r") : "";
      const facts = [[t("room"), num(cfg.room || "\u2014")]];
      if (c.wifi && c.wifi.ssid) {
        facts.push([t("wifi"), c.wifi.ssid]);
        facts.push([t("password"), c.wifi.password || "\u2014"]);
      }
      facts.push([t("checkout"), checkout]);
      const tag = tr(c.tagline);
      const sub = (tag && tag !== "[object Object]" ? tag : "") || c.address || "";
      return `<div class="ry-frame"><span class="ry-c tl">${CORNER}</span><span class="ry-c tr">${CORNER}</span><span class="ry-c bl">${CORNER}</span><span class="ry-c br">${CORNER}</span></div>
      <div class="ry-top">
        <div class="ry-brand">${c.logo ? `<span class="ry-logo"><img src="${esc2(abs(c.logo))}" alt=""></span>` : ""}
          <div><div class="ry-name">${esc2(tr(c.hotelName) || "Hotel")}</div>${sub ? `<div class="ry-sub">${esc2(sub)}</div>` : ""}</div></div>
        <div class="ry-clock"><span class="ry-time" id="clk-t"></span><span class="ry-cmeta"><span><span id="clk-p"></span><span class="wx" id="wx"></span></span><span id="clk-d"></span></span></div>
      </div>
      ${wifiQr}${menuQr}
      <div class="ry-mid">
        <div class="ry-orn">${ORN}</div>
        <div class="ry-hello">${esc2(t("welcome"))}${g ? ", " + esc2(t("guestDefault")) : ""}</div>
        <h1 class="ry-guest">${esc2(g ? g.name : t("guestDefault"))}</h1>
        ${tr(c.welcome) ? `<div class="ry-wish">${esc2(tr(c.welcome))}</div>` : ""}
        <div class="ry-facts">${facts.map((f) => `<div><span>${esc2(f[0])}</span><b>${esc2(f[1])}</b></div>`).join("")}</div>
        ${promoList().length && promoCfg().home !== false ? '<div class="ry-promo" id="promo"></div>' : ""}
      </div>
      ${cfg.standalone && cfg.adminUrl ? `<div class="adminlink">\u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AA\u09CD\u09AF\u09BE\u09A8\u09C7\u09B2 \xB7 Admin: <b>${esc2(cfg.adminUrl)}</b></div>` : ""}
      <div class="ry-tiles">
        ${homeTiles().map((x) => `<button class="ry-tile f" data-tile="${x.id}"><i class="ry-dot"></i>
          ${x.id === "roomservice" && active ? `<span class="badge">${num(active)}</span>` : ""}${x.id === "requests" && openRq() ? `<span class="badge">${num(openRq())}</span>` : ""}
          <span class="ry-ic">${RICON[x.id] || x.ic}</span><span class="ry-lb">${esc2(x.label || t(x.k))}</span></button>`).join("")}
      </div>`;
    }
    function themeHome(th, c, g, active, checkout) {
      const q = c.qr || {};
      const qrBox = (data, cap) => `<div class="th-qr"><div class="th-qrbox">${qrSvg(data)}</div><div class="th-qrcap">${esc2(cap)}</div></div>`;
      const qrs = (q.wifi !== false && c.wifi && c.wifi.ssid ? qrBox(wifiText(c.wifi), t("joinWifi")) : "") + (q.menu !== false && state && state.menuUrl ? qrBox(abs(state.menuUrl), t("scanMenu")) : "");
      const facts = [[t("room"), num(cfg.room || "\u2014")]];
      if (c.wifi && c.wifi.ssid) {
        facts.push([t("wifi"), c.wifi.ssid]);
        facts.push([t("password"), c.wifi.password || "\u2014"]);
      }
      facts.push([t("checkout"), checkout]);
      const fIcons = [RICON.room].concat(c.wifi && c.wifi.ssid ? [RICON.wifi, RICON.lock] : [], [RICON.checkout]);
      const factsHtml = `<div class="th-facts">${facts.map((f, i) => `<div class="th-fact"><i class="th-fi">${fIcons[i] || ""}</i><div class="th-fv"><span>${esc2(f[0])}</span><b>${esc2(f[1])}</b></div></div>`).join("")}</div>`;
      const qcard = (data, k, v) => `<div class="th-qc"><div class="th-qrbox">${qrSvg(data)}</div><div class="th-qt"><span>${esc2(k)}</span><b>${esc2(v)}</b></div></div>`;
      const qcards = (q.wifi !== false && c.wifi && c.wifi.ssid ? qcard(wifiText(c.wifi), t("scanWifi"), c.wifi.ssid) : "") + (q.menu !== false && state && state.menuUrl ? qcard(abs(state.menuUrl), t("scanMenu"), t("scanMenuSub")) : "");
      const qcardsHtml = qcards ? `<div class="th-qcs">${qcards}</div>` : "";
      const tag = tr(c.tagline);
      const sub = (tag && tag !== "[object Object]" ? tag : "") || c.address || "";
      const brand = `<div class="th-brand">${c.logo ? `<span class="th-logo"><img src="${esc2(abs(c.logo))}" alt=""></span>` : ""}
      <div class="th-bt"><div class="th-name">${esc2(tr(c.hotelName) || "Hotel")}</div>${sub ? `<div class="th-sub">${esc2(sub)}</div>` : ""}</div></div>`;
      const clock = `<div class="th-clock"><span class="th-time" id="clk-t"></span><span class="th-date"><span id="clk-d"></span><span class="wx" id="wx"></span></span></div>`;
      const hello = `<div class="th-hello">${esc2(t("welcome"))}</div><h1 class="th-guest">${esc2(g ? g.name : t("guestDefault"))}</h1>
      ${tr(c.welcome) ? `<div class="th-wish">${esc2(tr(c.welcome))}</div>` : ""}`;
      const tiles = `<div class="th-tiles">${homeTiles().map((x) => `<button class="th-tile f" data-tile="${x.id}">
      ${x.id === "roomservice" && active ? `<span class="badge">${num(active)}</span>` : ""}${x.id === "requests" && openRq() ? `<span class="badge">${num(openRq())}</span>` : ""}
      <span class="th-ic">${RICON[x.id] || x.ic}</span><span class="th-lb">${esc2(x.label || t(x.k))}</span></button>`).join("")}</div>`;
      const promo = promoList().length && promoCfg().home !== false ? '<div class="promo th-promo" id="promo"></div>' : "";
      const photo = `<div class="th-photo${c.background ? " has-image" : ""}"${c.background ? ` style="background-image:url('${esc2(abs(c.background))}')"` : ""}></div>`;
      const admin = cfg.standalone && cfg.adminUrl ? `<div class="adminlink">\u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AA\u09CD\u09AF\u09BE\u09A8\u09C7\u09B2 \xB7 Admin: <b>${esc2(cfg.adminUrl)}</b></div>` : "";
      if (th === "navy") {
        return `<div class="th-hero">${photo}<div class="th-shade"></div>
          <div class="th-top">${brand}${clock}</div>
          <div class="th-welcome">${hello}${factsHtml}</div>
          ${promo}
        </div>
        <div class="th-strip">${qrs ? `<div class="th-qrs">${qrs}</div>` : ""}${tiles}</div>${admin}`;
      }
      if (th === "resort") {
        return `<div class="th-top">${brand}${clock}</div>
        <div class="th-body">
          <div class="th-welcome">${hello}${factsHtml}</div>
          <div class="th-card">${photo}${promo}${qrs ? `<div class="th-qrs">${qrs}</div>` : ""}</div>
        </div>
        ${tiles}${admin}`;
      }
      if (th === "night") {
        return `${photo}<div class="th-shade"></div>
        <div class="th-top">${brand}<div class="th-chips"><span class="th-chip">${esc2(t("room"))} ${esc2(num(cfg.room || "\u2014"))}</span></div></div>
        <div class="th-body">
          <div class="th-welcome">${clock}${hello}${factsHtml}</div>
          ${qrs || promo ? `<div class="th-glass">${qrs ? `<div class="th-qrs">${qrs}</div>` : ""}${promo}</div>` : ""}
        </div>
        ${tiles}${admin}`;
      }
      const top = `<div class="th-top">${brand}${clock}</div>`;
      if (th === "golden" || th === "ocean" || th === "neon") {
        return `<div class="th-fx"></div>${top}
        <div class="th-body"><div class="th-welcome">${hello}${factsHtml}</div>
          ${promo || qcardsHtml ? `<div class="th-aside">${promo}${qcardsHtml}</div>` : ""}</div>
        <div class="th-dock">${tiles}</div>${admin}`;
      }
      if (th === "aurora") {
        return `<div class="th-fx"></div>
        <div class="th-top">${brand}<div class="th-chips"><span class="th-chip">${esc2(t("room"))} ${esc2(num(cfg.room || "\u2014"))}</span></div></div>
        <div class="th-left">${clock}${hello}${tiles}</div>
        <div class="th-aside">${promo}<div class="th-card">${factsHtml}</div>${qcardsHtml}</div>${admin}`;
      }
      if (th === "sand" || th === "garden") {
        return `${top}
        <div class="th-body"><div class="th-col"><div class="th-welcome">${hello}${factsHtml}</div>${qcardsHtml}</div>
          <div class="th-card">${photo}${promo}</div></div>
        ${tiles}${admin}`;
      }
      if (th === "cinema") {
        const hero = promo ? promo.replace('class="promo th-promo"', 'class="promo th-promo th-hero"') : `<div class="th-hero">${photo}<div class="th-shade"></div><h1 class="th-big">${esc2(g ? g.name : t("guestDefault"))}</h1></div>`;
        return `${hero}<div class="th-shade th-cshade"></div>
        <div class="th-head"><div class="th-hi"><b>${esc2(t("welcome"))}${g ? ", " + esc2(g.name) : ""}</b>
          <span>${esc2(tr(c.hotelName) || "Hotel")} \xB7 ${esc2(t("room"))} ${esc2(num(cfg.room || "\u2014"))}${c.wifi && c.wifi.ssid ? " \xB7 Wi-Fi: " + esc2(c.wifi.ssid) + (c.wifi.password ? " / " + esc2(c.wifi.password) : "") : ""} \xB7 <span id="clk-t"></span><span class="wx" id="wx"></span></span></div>
          ${qrs ? `<div class="th-qrs">${qrs}</div>` : ""}</div>
        ${tiles}${admin}`;
      }
      if (th === "business") {
        return `<div class="th-fx"></div>
        <div class="th-top">${brand}<div class="th-chips">${clock}<span class="th-chip">${esc2(t("room"))} ${esc2(num(cfg.room || "\u2014"))}</span></div></div>
        <div class="th-left"><div class="th-card">${hello}${factsHtml}${qrs ? `<div class="th-qrs">${qrs}</div>` : ""}</div></div>
        <div class="th-mid">${tiles}</div>
        ${promo ? `<div class="th-aside">${promo}</div>` : ""}${admin}`;
      }
      return `<div class="th-side">${brand}${tiles}</div>
      <div class="th-main">
        <div class="th-hero">${photo}<div class="th-shade"></div><div class="th-welcome">${hello}</div>${clock}</div>
        <div class="th-row">${qrs ? `<div class="th-box th-qrs">${qrs}</div>` : ""}<div class="th-box">${factsHtml}</div>${promo ? `<div class="th-box th-pbox">${promo}</div>` : ""}</div>
        ${admin}
      </div>`;
    }
    function renderHome() {
      if (KIND() !== "hotel") return renderPlayerHome();
      applyTheme();
      if (homeKind) {
        stopPlayback();
        homeKind = "";
        homeEl.className = "";
        if (document.body) document.body.classList.remove("sp-on");
      }
      const c = state && state.content || {};
      const g = state && state.guest;
      const active = (state && state.orders || []).filter((o) => o.status === "new" || o.status === "preparing").length + outbox.length;
      const checkout = g && g.checkoutAt ? fmtDate(g.checkoutAt, true) : c.checkoutTime ? num(c.checkoutTime) : "\u2014";
      const th = BRAND === "rangs" ? "" : THEME();
      const fresh = NEW_THEMES.indexOf(th) >= 0;
      homeEl.className = ROYAL() ? "royal-home" : fresh ? "th-home th-" + th + (["golden", "aurora", "cinema"].indexOf(th) >= 0 ? " th-colorful" : "") : "";
      homeEl.innerHTML = BRAND === "rangs" ? rangsHome(c, g, active, checkout) : ROYAL() ? royalHome(c, g, active, checkout) : fresh ? themeHome(th, c, g, active, checkout) : `
      <div class="top">
        <div class="brand">${c.logo ? `<img src="${esc2(abs(c.logo))}" alt="">` : ""}<div class="name">${esc2(tr(c.hotelName) || "Hotel")}</div></div>
        <div class="clock"><div class="clock-row"><span class="wx" id="wx"></span><span class="time" id="clk-t"></span></div><div class="date" id="clk-d"></div></div>
      </div>
      <div class="mid"><div class="welcome">
        <div class="hello">${esc2(t("welcome"))}</div>
        <h1>${esc2(g ? g.name : t("guestDefault"))}</h1>
        <p>${esc2(tr(c.welcome))}</p>
        <div class="chips">
          <div class="chip"><div class="k">${t("room")}</div><div class="v">${esc2(num(cfg.room || "\u2014"))}</div></div>
          ${c.wifi && c.wifi.ssid ? `<div class="chip"><div class="k">${t("wifi")}</div><div class="v">${esc2(c.wifi.ssid)}</div></div>
          <div class="chip"><div class="k">${t("password")}</div><div class="v">${esc2(c.wifi.password || "\u2014")}</div></div>` : ""}
          <div class="chip"><div class="k">${t("checkout")}</div><div class="v">${esc2(checkout)}</div></div>
        </div>
        ${qrCards()}
      </div>${promoList().length && promoCfg().home !== false ? '<div class="promo" id="promo"></div>' : ""}</div>
      ${cfg.standalone && cfg.adminUrl ? `<div class="adminlink">\u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AA\u09CD\u09AF\u09BE\u09A8\u09C7\u09B2 \xB7 Admin: <b>${esc2(cfg.adminUrl)}</b></div>` : ""}
      <div class="tiles" style="grid-template-columns:repeat(${homeTiles().length},1fr)">
        ${homeTiles().map((x) => `<button class="tile f" data-tile="${x.id}">
          ${x.id === "roomservice" && active ? `<span class="badge">${num(active)}</span>` : ""}${x.id === "requests" && openRq() ? `<span class="badge">${num(openRq())}</span>` : ""}
          <span class="ic">${x.ic}</span><span class="lb">${esc2(x.label || t(x.k))}</span></button>`).join("")}
      </div>`;
      const bg = $("#bg");
      if (c.background) {
        bg.style.backgroundImage = `url("${abs(c.background)}")`;
        bg.classList.add("has-image");
      } else {
        bg.style.backgroundImage = "";
        bg.classList.remove("has-image");
      }
      tickClock();
      showPromo();
      const prev = focused && focused.dataset && focused.dataset.tile;
      focused = null;
      if (activeLayer() === homeEl) ensureFocus(prev ? `[data-tile="${prev}"]` : '[data-tile="livetv"]');
    }
    const KIND = () => {
      const k = state && state.kind || "hotel";
      return SIGNAGE_APP && k === "hotel" ? "signage" : k;
    };
    let localBroken = false, localBrokenAt = 0;
    const mediaSrc = (u) => {
      const a = abs(u);
      if (localBroken && Date.now() - localBrokenAt < 10 * 60 * 1e3) return a;
      localBroken = false;
      try {
        return A && A.mediaLocal && /^https?:/.test(a) && A.mediaLocal(a) || a;
      } catch (e) {
        return a;
      }
    };
    const isLocal = (src) => /^http:\/\/127\.0\.0\.1:\d+\/m\//.test(src);
    let usb = { on: false, at: 0, simple: false, data: null, base: "" };
    const usbMap = (v, base) => {
      if (Array.isArray(v)) return v.map((x) => usbMap(x, base));
      if (v && typeof v === "object") {
        const o = {};
        for (const k in v) o[k] = usbMap(v[k], base);
        return o;
      }
      return typeof v === "string" && /^media\/[\w.-]+$/.test(v) ? base + v : v;
    };
    function usbSignage(d, base) {
      const it = (list, p) => (list || []).map((x, i) => x.type === "text" ? { id: p + i, type: "text", text: x.text, size: 90, bg: "#0b2e66", color: "#ffffff", duration: 10 } : { id: p + i, type: x.type, url: base + x.file, name: x.name || "", title: "", duration: x.type === "image" ? 10 : void 0 });
      const pls = [
        { id: "u0", name: "USB", items: it(d.root, "r") },
        { id: "u1", name: "section-1", items: it(d.s1, "a") },
        { id: "u2", name: "section-2", items: it(d.s2, "b") },
        { id: "u3", name: "section-3", items: it(d.s3, "c") }
      ];
      const lay = String(d.layout || "");
      const sections = pls[1].items.length || pls[2].items.length;
      return {
        playlists: pls,
        defaultPlaylist: pls[1].items.length ? "u1" : "u0",
        sidePlaylist: "u2",
        thirdPlaylist: "u3",
        layout: /portrait|খাড়া/.test(lay) ? "portrait" : /split|বিভক্ত/.test(lay) || sections && !/full/.test(lay) ? "split" : "full",
        rotate: /270/.test(lay) ? "270" : /90/.test(lay) ? "90" : "",
        fit: "cover",
        clock: true,
        header: true,
        notice: d.scroll || "",
        noticeMode: d.scroll ? "rtl" : "",
        noticeSpeed: "normal",
        screens: {},
        groups: {},
        rules: []
      };
    }
    function usbWrap(s) {
      if (!usb.on || !usb.data) return s;
      const saved = Number((((s || {}).content || {}).signage || {}).savedAt) || 0;
      if (saved > usb.at) {
        usb.on = false;
        try {
          if (A && A.usbOff) A.usbOff();
        } catch (e) {
        }
        return s;
      }
      const base = s || { room: cfg.room, kind: "signage", guest: null, orders: [], menu: [], notices: [], floor: "" };
      const content = {};
      for (const k in base.content || {}) content[k] = base.content[k];
      if (usb.simple) content.signage = usbSignage(usb.data, usb.base);
      else {
        const m = usbMap((usb.data.manifest || {}).content || {}, usb.base);
        content.signage = m.signage || {};
        if (m.hotelName && (m.hotelName.bn || m.hotelName.en)) content.hotelName = m.hotelName;
        if (m.logo) content.logo = m.logo;
        if (m.weather && !content.weather) content.weather = m.weather;
      }
      const o = {};
      for (const k in base) o[k] = base[k];
      o.kind = "signage";
      o.content = content;
      return o;
    }
    let usbAskUntil = 0, usbErrUntil = 0;
    function usbBox(html) {
      let el = document.getElementById("usbask");
      if (!html) {
        if (el) el.parentNode.removeChild(el);
        return;
      }
      if (!el) {
        el = document.createElement("div");
        el.id = "usbask";
        document.body.appendChild(el);
      }
      if (el.getAttribute("data-h") !== html) {
        el.innerHTML = html;
        el.setAttribute("data-h", html);
      }
    }
    const usbAsking = () => !!document.getElementById("usbask") && usbAskUntil > 0;
    function usbCancel() {
      usbAskUntil = 0;
      usbBox("");
      try {
        A.usbDismiss();
      } catch (e) {
      }
    }
    function usbTick() {
      if (!A || !A.usbState || KIND() === "hotel") return;
      let st;
      try {
        st = JSON.parse(A.usbState() || "null");
      } catch (e) {
        return;
      }
      if (!st) return;
      const now2 = Date.now();
      if (st.status === "found") {
        if (!usbAskUntil) usbAskUntil = now2 + 1e4;
        const left = Math.ceil((usbAskUntil - now2) / 1e3);
        if (left <= 0) {
          usbAskUntil = 0;
          try {
            A.usbAccept();
          } catch (e) {
          }
        } else usbBox(`<div class="ua-in"><div class="ua-ic">\u{1F4BE}</div><div class="ua-t">${esc2(t("usbFound"))}</div><div class="ua-n">${esc2(t("usbWill", { n: num(left) }))}</div><div class="ua-s">${esc2(t("usbCancel"))}</div></div>`);
      } else if (st.status === "copying") {
        usbAskUntil = 0;
        const p = Number(st.pct) || 0;
        usbBox(`<div class="ua-in"><div class="gate-spin"></div><div class="ua-t">${esc2(t("usbCopy"))}</div><div class="gate-bar"><i style="width:${Math.max(3, p)}%"></i></div><div class="ua-n">${num(p)}%</div><div class="ua-s">${esc2(t("usbCopyS"))}</div></div>`);
      } else if (st.status === "error" || st.status === "noperm") {
        usbAskUntil = 0;
        if (!usbErrUntil) usbErrUntil = now2 + 2e4;
        if (now2 < usbErrUntil) {
          const perm = st.status === "noperm";
          usbBox(`<div class="ua-in"><div class="ua-ic">\u26A0</div><div class="ua-t">${esc2(t(perm ? "usbPerm" : /^space/.test(st.error) ? "usbSpace" : "usbErr"))}</div><div class="ua-s">${esc2(perm ? t("usbPermS") : String(st.error || ""))}</div></div>`);
        } else usbBox("");
      } else {
        usbAskUntil = 0;
        usbErrUntil = 0;
        usbBox("");
      }
      const on = !!st.on && !!st.data;
      if (on && (!usb.on || usb.at !== st.at)) {
        usb = { on: true, at: Number(st.at) || 0, simple: !!st.simple, data: st.data, base: st.base || "" };
        state = usbWrap(serverState);
        if (!usb.on) return;
        renderAll();
        sendStatus();
      } else if (!on && usb.on) {
        usb = { on: false, at: 0, simple: false, data: null, base: "" };
        state = serverState;
        renderAll();
        sendStatus();
      }
      let mark = document.getElementById("usbmark");
      if (usb.on && !mark) {
        mark = document.createElement("div");
        mark.id = "usbmark";
        mark.textContent = "USB";
        document.body.appendChild(mark);
      } else if (!usb.on && mark) mark.parentNode.removeChild(mark);
    }
    setInterval(usbTick, 2e3);
    setTimeout(usbTick, 300);
    let mediaSyncKey = "";
    function mediaUrls() {
      if (usb.on) return [];
      const c = state && state.content || {}, urls = [];
      const one = (u) => {
        if (u && urls.indexOf(abs(u)) < 0) urls.push(abs(u));
      };
      const prods = (c.signage || {}).products || [];
      one(((c.signage || {}).watermark || {}).on && c.signage.watermark.image);
      const add = (list) => (list || []).forEach((x) => {
        if (!x) return;
        one(x.url);
        one(x.image);
        (x.pages || []).forEach(one);
        if (x.type === "slide") (x.products || []).forEach((id) => {
          const p = prods.filter((q) => q && q.id === id)[0];
          if (p) {
            one(p.image);
            one(p.video);
          }
        });
      });
      if (KIND() !== "signage") {
        add((c.showroom || {}).playlist);
        prods.forEach((p) => add([{ url: p && p.image }, { url: p && p.video }]));
        return urls;
      }
      const sg = c.signage || {}, e = sgEff(), lists = sg.playlists || [];
      const ids = [];
      const want = (id) => {
        if (id && id !== "auto" && id !== "own" && ids.indexOf(id) < 0) ids.push(id);
      };
      const me = String(cfg.room || ""), grp = String(state && state.floor || "");
      (sg.rules || []).forEach((r) => {
        const tg = String(r.target || "").trim();
        if (!tg || tg === me || tg === grp) want(r.playlist);
      });
      if (e.screenPlaylist && lists.some((p) => p.id === e.screenPlaylist)) want(e.screenPlaylist);
      else want(sg.defaultPlaylist || lists[0] && lists[0].id);
      const lay = String(e.layout || "").indexOf("custom:") === 0 ? customLayout(e) : null;
      if (lay) (lay.zones || []).forEach((z) => {
        if (z && z.kind === "playlist") {
          if (z.playlist === "own") add(z.items);
          else want(z.playlist);
        }
      });
      else if (e.layout === "split" || e.layout === "portrait") {
        want(e.sidePlaylist);
        if (e.layout === "portrait") want(e.thirdPlaylist);
      }
      ids.forEach((id) => {
        const p = lists.filter((x) => x.id === id)[0];
        if (p) add(p.items);
      });
      return urls;
    }
    function mediaSync() {
      if (!A || !A.mediaSync || !state) return;
      const k = JSON.stringify(mediaUrls());
      if (k === mediaSyncKey) return;
      mediaSyncKey = k;
      try {
        A.mediaSync(k);
      } catch (e) {
      }
    }
    setInterval(() => {
      mediaSyncKey = "";
      mediaSync();
    }, 10 * 60 * 1e3);
    setInterval(() => sendStatus(), 2 * 60 * 1e3);
    function wmTick() {
      const on = KIND() !== "hotel" && state;
      const sg = on && state.content && state.content.signage || {}, w = sg.watermark || {};
      const k = window.innerHeight / 1080;
      const put = (id, show, html, css) => {
        let el = document.getElementById(id);
        if (!show) {
          if (el) el.parentNode.removeChild(el);
          return;
        }
        if (!el) {
          el = document.createElement("div");
          el.id = id;
          el.className = "wm";
          document.body.appendChild(el);
        }
        if (el.getAttribute("data-k") !== html + css) {
          el.setAttribute("data-k", html + css);
          el.innerHTML = html;
          el.style.cssText = css;
        }
      };
      const pos = { tl: "top:2.2vh;left:1.6vw", tr: "top:2.2vh;right:1.6vw", bl: "bottom:2.2vh;left:1.6vw", br: "bottom:2.2vh;right:1.6vw" }[w.pos] || "bottom:2.2vh;right:1.6vw";
      const size = Math.round(Math.max(16, Math.min(240, Number(w.size) || 48)) * k), op = Math.max(0.2, Math.min(1, Number(w.opacity) || 0.55));
      const own = on && w.on && (w.image || w.text);
      put("wm", own, (w.image ? `<img src="${esc2(mediaSrc(w.image))}" style="height:${size}px" alt="">` : "") + (w.text ? `<span style="font-size:${Math.round(size * 0.5)}px">${esc2(w.text)}</span>` : ""), `${pos};opacity:${op}`);
      const f = on && state.forcedWm;
      put("wmf", !!f, `<span>${esc2(f || "")}</span>`, `bottom:${own && (w.pos || "br") === "br" ? 9 : 2.2}vh;right:1.6vw;font-size:${Math.round(22 * k)}px`);
    }
    let brandKey = "";
    function applyBrand(b) {
      const key = JSON.stringify(b || null);
      if (key === brandKey) return;
      brandKey = key;
      if (!T.__orig) T.__orig = JSON.parse(JSON.stringify({ bn: T.bn, en: T.en }));
      ["bn", "en"].forEach((l) => Object.keys(T.__orig[l]).forEach((k2) => {
        let v = T.__orig[l][k2];
        if (b && typeof v === "string") v = v.replace(/Atithi Signage/g, b.sgEn || b.en + " Signage").replace(/Atithi TV/g, b.tvEn || b.en + " TV").replace(/অতিথি টিভি/g, b.tvBn || b.bn + " \u099F\u09BF\u09AD\u09BF");
        T[l][k2] = v;
      }));
    }
    function urgentTick() {
      const a = state && state.alert;
      let el = document.getElementById("urgent");
      const on = a && KIND() !== "hotel" && now() < Number(a.until);
      if (!on) {
        if (el) el.parentNode.removeChild(el);
        return;
      }
      if (!el) {
        el = document.createElement("div");
        el.id = "urgent";
        document.body.appendChild(el);
      }
      const txt = String(a.text || ""), n = txt.length;
      const size = n < 20 ? 9 : n < 50 ? 7 : n < 100 ? 5.2 : n < 180 ? 4 : 3.2;
      const html = `<div class="ug-in" style="font-size:${size}vmin">${esc2(txt).replace(/\n/g, "<br>")}</div>`;
      if (el.getAttribute("data-k") !== a.id + html) {
        el.setAttribute("data-k", a.id + html);
        el.innerHTML = html;
        el.style.background = /^#[0-9a-f]{6}$/i.test(a.bg || "") ? a.bg : "#c4161f";
        el.style.color = /^#[0-9a-f]{6}$/i.test(a.color || "") ? a.color : "#ffffff";
      }
    }
    setInterval(urgentTick, 1e3);
    let gateFrom = 0, gateMoved = 0, gateSig = "", gateGaveUp = false;
    function gateState() {
      if (gateGaveUp || usb.on || KIND() === "hotel" || !A || !A.mediaLocal || !A.mediaStatus || !state || store.get("mediaFilled", false)) return null;
      const urls = mediaUrls();
      if (!urls.length) return null;
      let done = 0;
      urls.forEach((u) => {
        try {
          if (A.mediaLocal(u)) done++;
        } catch (e) {
        }
      });
      if (done >= urls.length || !gateFrom && done > 0) {
        store.set("mediaFilled", true);
        return null;
      }
      const st = cacheStatus() || {};
      const mb = (st.mb || 0) + (st.partMb || 0), t0 = Date.now(), sig = done + ":" + mb;
      if (!gateFrom) gateFrom = t0;
      if (sig !== gateSig) {
        gateSig = sig;
        gateMoved = t0;
      }
      if (t0 - gateFrom > 20 * 6e4 || t0 - gateMoved > 3 * 6e4) {
        gateGaveUp = true;
        return null;
      }
      if (st.freeMb != null && st.freeMb < 20 && !(st.partMb > 0)) {
        gateGaveUp = true;
        return null;
      }
      return { done, total: urls.length, mb };
    }
    function gateHtml(g) {
      const pct = Math.round(100 * g.done / g.total);
      return `<div class="gate-in"><div class="gate-spin"></div><div class="gate-t">${esc2(t("gateT"))}</div>
      <div class="gate-bar"><i style="width:${Math.max(3, pct)}%"></i></div>
      <div class="gate-n">${num(pct)}% \xB7 ${num(g.done)}/${num(g.total)} ${esc2(t("gateF"))}${g.mb ? ` \xB7 ${num(g.mb)} MB ${esc2(t("gateMb"))}` : ""}</div>
      <div class="gate-s">${esc2(t("gateS"))}</div></div>`;
    }
    function gateTick() {
      const g = gateState();
      let el = document.getElementById("gate");
      if (!g) {
        if (el) {
          el.parentNode.removeChild(el);
          renderPlayerHome();
        }
        return false;
      }
      if (!el) {
        el = document.createElement("div");
        el.id = "gate";
        document.body.appendChild(el);
      }
      const html = gateHtml(g);
      if (el.getAttribute("data-h") !== html) {
        el.innerHTML = html;
        el.setAttribute("data-h", html);
      }
      return true;
    }
    setInterval(() => {
      if (document.getElementById("gate")) gateTick();
    }, 3e3);
    function cacheStatus() {
      try {
        const j = A && A.mediaStatus ? JSON.parse(A.mediaStatus() || "null") : null;
        return j && j.total >= 0 ? { total: j.total | 0, done: j.done | 0, mb: j.mb | 0, freeMb: j.freeMb == null ? void 0 : j.freeMb | 0, partMb: j.partMb | 0 } : null;
      } catch (e) {
        return null;
      }
    }
    let homeKind = "";
    const mkPlayer = (stage, cap, dots) => ({ stage, cap, dots, key: "", items: [], idx: -1, timer: null, opts: {}, emptyText: "" });
    const players = { main: mkPlayer("pl-stage", "pl-cap", ""), side: mkPlayer("sp-side", "sp-side-cap", "sp-dots"), third: mkPlayer("sp-third", "sp-third-cap", "sp-third-dots") };
    const zonePlayers = {};
    const allPlayers = () => [players.main, players.side, players.third].concat(Object.keys(zonePlayers).map((k) => zonePlayers[k]));
    const toMin = (v) => {
      const m = /^(\d{1,2}):(\d{2})$/.exec(String(v || "").trim());
      return m ? Number(m[1]) * 60 + Number(m[2]) : null;
    };
    function signagePlaylist() {
      const sg = (state && state.content || {}).signage || {};
      const lists = sg.playlists || [];
      const byId = (id) => lists.filter((p) => p.id === id)[0];
      const d = bdDate(now());
      const mins = d.getHours() * 60 + d.getMinutes(), day = d.getDay();
      for (const rule of sg.rules || []) {
        const tgt = String(rule.target || "").trim();
        if (tgt && tgt !== String(state && state.floor || "") && tgt !== String(cfg.room)) continue;
        if (rule.days && rule.days.length && rule.days.indexOf(day) < 0) continue;
        const f = toMin(rule.from), to = toMin(rule.to);
        if (f != null && to != null && !(f <= to ? mins >= f && mins < to : mins >= f || mins < to)) continue;
        const pl = byId(rule.playlist);
        if (pl) return pl;
      }
      const e = sgEff();
      if (e.screenPlaylist && byId(e.screenPlaylist)) return byId(e.screenPlaylist);
      return byId(sg.defaultPlaylist) || lists[0] || null;
    }
    function stopPlayback(p) {
      if (!p) {
        allPlayers().forEach((x) => stopPlayback(x));
        return;
      }
      playEnd(p);
      clearTimeout(p.timer);
      const st = document.getElementById(p.stage);
      if (st) Array.prototype.slice.call(st.querySelectorAll("video")).forEach((v) => {
        try {
          v.pause();
          v.removeAttribute("src");
          v.load();
        } catch (e) {
        }
      });
      if (st) st.innerHTML = "";
      if (NV.active[p.stage]) {
        try {
          A.nvStop(p.stage);
        } catch (e) {
        }
        delete NV.active[p.stage];
        delete NV.rects[p.stage];
        NV.playing[p.stage] = false;
        delete NV.handlers[p.stage];
      }
      Object.assign(p, { key: "", items: [], idx: -1, timer: null, opts: {}, emptyText: "" });
    }
    const playable = (x) => !!x && (x.type === "slide" || x.type === "text" || x.type === "tpl" || (x.type === "pdf" ? !!(x.pages && x.pages.length) : !!x.url));
    const expandItems = (items) => {
      const out = [];
      (items || []).filter(playable).forEach((x) => {
        if (x.type !== "pdf") {
          out.push(x);
          return;
        }
        x.pages.forEach((u, i) => out.push({ type: "image", url: u, duration: x.duration || 10, id: x.id, name: x.name || "PDF", page: i + 1, pdf: true, from: x.from, to: x.to }));
      });
      return out;
    };
    function inDates(x) {
      const d = (v, end) => {
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || ""));
        return m ? Date.UTC(+m[1], +m[2] - 1, +m[3] + (end ? 1 : 0)) - BD_MS : NaN;
      };
      const t2 = now(), f = d(x.from, false), e = d(x.to, true);
      return !(t2 < f) && !(t2 >= e);
    }
    const NV = { active: {}, playing: {}, rects: {}, handlers: {}, bad: {}, bg: "", saved: [] };
    const nvApp = (() => {
      try {
        return !!(A && A.nvAvailable && A.nvAvailable());
      } catch (e) {
        return false;
      }
    })();
    const nvUse = (it) => nvApp && KIND() !== "hotel" && !store.get("nvOff", false) && !(Number(sgEff().rotate) > 0) && !NV.bad[it.url];
    const nvRect = (e) => {
      const r = e.getBoundingClientRect(), k = window.devicePixelRatio || 1;
      return [Math.round(r.left * k), Math.round(r.top * k), Math.round(r.width * k), Math.round(r.height * k)];
    };
    window.__nvEvent = (id, ev, code) => {
      const h = NV.handlers[id];
      if (ev === "playing") NV.playing[id] = true;
      if (ev !== "playing") NV.playing[id] = false;
      if (h && h[ev]) h[ev](code);
    };
    function nvBgOff(el) {
      for (let e = el.parentNode; e && e.nodeType === 1; e = e.parentNode) {
        if (e.getAttribute("data-nvbg") != null) continue;
        const cs = getComputedStyle(e), col = cs.backgroundColor;
        const paints = col && col !== "transparent" && !/rgba\(.*,\s*0\)$/.test(col) || cs.backgroundImage && cs.backgroundImage !== "none";
        if (!paints) continue;
        if (!NV.bg && col && col !== "transparent" && !/rgba\(.*,\s*0\)$/.test(col)) NV.bg = col;
        NV.saved.push([e, e.style.getPropertyValue("background"), e.style.getPropertyPriority("background")]);
        e.setAttribute("data-nvbg", "");
        e.style.setProperty("background", "transparent", "important");
      }
    }
    function nvBgBack() {
      NV.saved.forEach(([e, v, pr]) => {
        e.style.removeProperty("background");
        if (v) e.style.setProperty("background", v, pr);
        e.removeAttribute("data-nvbg");
      });
      NV.saved = [];
      NV.bg = "";
    }
    function nvSync() {
      const holes = Array.prototype.slice.call(document.querySelectorAll("[data-nv]"));
      const live = {};
      holes.forEach((e) => {
        const id = e.getAttribute("data-nv"), r = nvRect(e);
        live[id] = e;
        const k = r.join(",");
        if (NV.active[id] && NV.rects[id] !== k) {
          NV.rects[id] = k;
          try {
            A.nvRect(id, r[0], r[1], r[2], r[3]);
          } catch (x) {
          }
        }
      });
      Object.keys(NV.active).forEach((id) => {
        if (!live[id]) {
          try {
            A.nvStop(id);
          } catch (x) {
          }
          delete NV.active[id];
          delete NV.rects[id];
          NV.playing[id] = false;
        }
      });
      let cv = document.getElementById("nvbg");
      if (!holes.length) {
        if (cv) {
          cv.parentNode.removeChild(cv);
          nvBgBack();
        }
        document.documentElement.classList.remove("nv-on");
        return;
      }
      document.documentElement.classList.add("nv-on");
      holes.forEach(nvBgOff);
      if (!cv) {
        cv = document.createElement("canvas");
        cv.id = "nvbg";
        cv.style.cssText = "position:fixed;left:0;top:0;width:100%;height:100%;z-index:-1;pointer-events:none";
        document.body.insertBefore(cv, document.body.firstChild);
      }
      const W = window.innerWidth, H = window.innerHeight;
      if (cv.width !== W || cv.height !== H) {
        cv.width = W;
        cv.height = H;
      }
      const g = cv.getContext("2d");
      g.fillStyle = NV.bg || "#000";
      g.fillRect(0, 0, W, H);
      holes.forEach((e) => {
        const r = e.getBoundingClientRect();
        g.clearRect(Math.floor(r.left), Math.floor(r.top), Math.ceil(r.width) + 1, Math.ceil(r.height) + 1);
      });
    }
    setInterval(() => {
      if (nvApp && (Object.keys(NV.active).length || document.getElementById("nvbg"))) nvSync();
    }, 700);
    function nvStart(id, el, url, loop, muted, fit) {
      NV.active[id] = true;
      NV.playing[id] = false;
      nvSync();
      const r = nvRect(el);
      NV.rects[id] = r.join(",");
      try {
        A.nvPlay(id, url, r[0], r[1], r[2], r[3], !!loop, !!muted, fit);
      } catch (x) {
        return false;
      }
      return true;
    }
    function playItems(p, items, opts, emptyText) {
      const list = expandItems(items);
      const key = JSON.stringify([list, opts]);
      if (p.key === key) return;
      stopPlayback(p);
      Object.assign(p, { key, items: list, idx: -1, timer: null, opts, emptyText });
      nextItem(p);
    }
    function sgEff() {
      const sg = SG(), g = (sg.groups || {})[String(state && state.floor || "")] || {}, sc = (sg.screens || {})[String(cfg.room)] || {};
      const o = {};
      for (const k in sg) o[k] = sg[k];
      [g, sc].forEach((x) => ["layout", "fit", "sideFit", "sidePlaylist", "thirdPlaylist", "align", "rotate"].forEach((k) => {
        if (x[k] != null && x[k] !== "") o[k] = x[k];
      }));
      o.screenPlaylist = sc.playlist || g.playlist || "";
      return o;
    }
    let plays = store.get("plays", []);
    const itemCid = (it) => String(it.id || it.url || it.type + ":" + (it.products || []).join(",") + String(it.text || "").slice(0, 30));
    const itemName = (it) => {
      if (it.pdf) return `${it.name} \u2014 \u09AA\u09BE\u09A4\u09BE ${it.page}`;
      if (it.name || it.title) return it.name || it.title;
      if (it.type === "text") return String(it.text || "").split("\n")[0].slice(0, 60) || "\u09B2\u09C7\u0996\u09BE";
      if (it.type === "tpl") return String(it.title || it.tpl || "Template").slice(0, 60);
      if (it.type === "slide") return "\u09AA\u09A3\u09CD\u09AF-\u09B8\u09CD\u09B2\u09BE\u0987\u09A1: " + slideProducts(it).map((x) => x.model).join(", ");
      if (it.type === "web") return "\u0993\u09AF\u09BC\u09C7\u09AC: " + String(it.url || "").replace(/^https?:\/\//, "").replace(/\/$/, "").slice(0, 80);
      return String(it.url || "").split("?")[0].split("/").pop() || it.type;
    };
    function playEnd(p) {
      if (!p || !p.cur) return;
      const sec = Math.round((Date.now() - p.cur.t0) / 1e3);
      if (sec >= 1 && powerOn) {
        plays.push({ cid: p.cur.cid, name: p.cur.name, type: p.cur.type, at: p.cur.at, sec });
        if (plays.length > 3e3) plays = plays.slice(-3e3);
        store.set("plays", plays);
      }
      p.cur = null;
    }
    function playStart(p, it) {
      playEnd(p);
      if (KIND() === "hotel") return;
      p.cur = { cid: itemCid(it), name: itemName(it), type: it.pdf ? "pdf" : it.type, at: now(), t0: Date.now(), thumb: it.type === "image" ? it.url : it.image || it.poster || "" };
      if (p === players.main) sendStatus();
      else if (!sendStatus.soon) sendStatus.soon = setTimeout(() => {
        sendStatus.soon = 0;
        sendStatus();
      }, 1e3);
    }
    function flushPlays() {
      allPlayers().forEach((p) => {
        if (p.cur && Date.now() - p.cur.t0 > 6e5) {
          const c = p.cur;
          playEnd(p);
          p.cur = { cid: c.cid, name: c.name, type: c.type, at: now(), t0: Date.now(), thumb: c.thumb };
        }
      });
      if (!plays.length || !ws || !wsOk) return;
      while (plays.length) ws.send(JSON.stringify({ type: "plays", items: plays.splice(0, 500) }));
      store.set("plays", plays);
    }
    let vidLimit = store.get("vidLimit", null);
    const playingVideos = () => Array.prototype.filter.call(document.querySelectorAll("video"), (v) => v.parentNode && !v.paused && v.readyState >= 2 && v.currentTime > 0).length + (typeof NV === "object" ? Object.keys(NV.playing).filter((k) => NV.playing[k]).length : 0);
    function noteVideoStuck(v) {
      const others = playingVideos();
      if (!isLocal(v.src || "") || others < 1) return;
      if (vidLimit == null || others < vidLimit) {
        vidLimit = others;
        store.set("vidLimit", vidLimit);
        setTimeout(sendStatus, 500);
      }
    }
    let vidWantMax = 0, vidWantKey = "";
    setInterval(() => {
      const key = JSON.stringify(customLayout(sgEff()) || sgEff().layout || "");
      if (key !== vidWantKey) {
        vidWantKey = key;
        vidWantMax = 0;
      }
      vidWantMax = Math.max(vidWantMax, allPlayers().filter((p) => p.cur && p.cur.type === "video").length);
    }, 3e3);
    function videoInfo() {
      let dec = null;
      try {
        dec = A && A.videoDecoders ? JSON.parse(A.videoDecoders() || "null") : null;
      } catch (e) {
        dec = null;
      }
      return { zones: vidWantMax, playing: playingVideos(), limit: vidLimit, dec: dec && dec.avc ? dec.avc | 0 : null };
    }
    function sendStatus() {
      try {
        if (!ws || !wsOk || KIND() === "hotel") return;
      } catch (e) {
        return;
      }
      const ps = allPlayers().filter((p) => p && p.cur), c = players.main.cur || ps[0] && ps[0].cur || null;
      const withPic = ps.filter((p) => p.cur.thumb)[0];
      const th = c && c.thumb || (withPic ? withPic.cur.thumb : "");
      let pl = "";
      try {
        const e = sgEff(), lay = customLayout(e);
        pl = lay ? lay.name || "" : (signagePlaylist() || {}).name || "";
      } catch (e) {
        pl = "";
      }
      ws.send(JSON.stringify({ type: "status", now: powerOn ? c ? c.name : "" : "", itemType: c ? c.type : "", thumb: typeof th === "string" ? th : "", pl: String(pl || ""), power: powerOn ? "on" : "off", cache: cacheStatus(), usb: { on: usb.on, at: usb.at, simple: usb.simple }, vid: videoInfo() }));
    }
    let powerOn = true;
    let manualPower = store.get("manualPower", null);
    const bdMin = () => Math.floor((now() + 6 * 36e5) / 6e4 % 1440);
    function scheduledOn(sch) {
      if (!sch || !sch.enabled) return null;
      const off = toMin(sch.off), on = toMin(sch.on);
      if (off == null || on == null || off === on) return null;
      const m = bdMin();
      return !(off < on ? m >= off && m < on : m >= off || m < on);
    }
    function lastSwitch(sch) {
      const dayStart = now() - bdMin() * 6e4 - now() % 6e4;
      let best = 0;
      [toMin(sch.off), toMin(sch.on)].forEach((m) => {
        [0, -1].forEach((d) => {
          const t2 = dayStart + d * 864e5 + m * 6e4;
          if (t2 <= now() && t2 > best) best = t2;
        });
      });
      return best;
    }
    function powerTick() {
      if (KIND() === "hotel") {
        if (!powerOn) setPower(true);
        return;
      }
      const sch = sgEff().power;
      const s = scheduledOn(sch);
      let want = s == null ? true : s;
      if (manualPower && (s == null || manualPower.at > lastSwitch(sch))) want = !!manualPower.on;
      setPower(want);
    }
    function setPower(on) {
      if (on === powerOn) return;
      if (!on) allPlayers().forEach((x) => playEnd(x));
      powerOn = on;
      let blank = document.getElementById("blank");
      if (!blank && document.body) {
        blank = document.createElement("div");
        blank.id = "blank";
        document.body.appendChild(blank);
      }
      if (blank) blank.className = on ? "" : "on";
      try {
        if (A && A.setScreenPower) A.setScreenPower(on);
      } catch (e) {
      }
      if (!on) stopPlayback();
      else {
        homeKind = "";
        if (!viewName && KIND() !== "hotel") renderPlayerHome();
      }
      sendStatus();
    }
    const TEXT_FONTS = [
      "Hind Siliguri",
      "Baloo Da 2",
      "Tiro Bangla",
      "Galada",
      "Atma",
      "Mina",
      "Noto Serif Bengali",
      "Anek Bangla",
      "Poppins",
      "Montserrat",
      "Playfair Display",
      "Bebas Neue",
      "Oswald",
      "Lobster",
      "Pacifico",
      "Dancing Script"
    ];
    const fontCss = (f) => TEXT_FONTS.indexOf(f) >= 0 ? `font-family:'${f}','Noto Sans Bengali','Hind Siliguri',sans-serif;` : "";
    const SPEED = { vslow: 55, slow: 95, normal: 160, fast: 260, vfast: 400 };
    const textPx = (v) => {
      const n = Number(v);
      return n >= 20 && n <= 400 ? n : { s: 60, m: 90, l: 130, xl: 180 }[v] || 90;
    };
    function textSlideHtml(it) {
      const size = textPx(it.size), raw = String(it.text || "");
      const al = ["left", "right"].indexOf(it.align) >= 0 ? it.align : "center";
      const va = it.valign === "top" ? "flex-start" : it.valign === "bottom" ? "flex-end" : "center";
      const bg = hexOk(it.bg, "#0b2e66"), bg2 = it.bg2 ? hexOk(it.bg2, "") : "";
      const look = `${fontCss(it.font)}font-weight:${it.weight === "400" ? 400 : 700};${it.italic ? "font-style:italic;" : ""}${it.shadow ? "text-shadow:0 4px 18px rgba(0,0,0,.55);" : ""}font-size:${size}px`;
      const sp = SPEED[it.speed] || SPEED.normal;
      let inner;
      if (it.scroll === "rtl" || it.scroll === "ltr") {
        const line = raw.split("\n").filter((x) => x.trim()).join("     \xB7     ");
        const sec = Math.max(6, Math.round((line.length * size * 0.55 + 1920) / sp));
        inner = `<div class="slt-mq ${it.scroll === "ltr" ? "slt-ltr" : ""}" style="${look}"><span style="animation-duration:${sec}s">${esc2(line)}</span></div>`;
      } else if (it.scroll === "up") {
        const lines = raw.split("\n").map((l) => esc2(l)).join("<br>");
        const sec = Math.max(6, Math.round((raw.split("\n").length * size * 1.3 + 1080) / sp));
        inner = `<div class="slt-up" style="${look};text-align:${al}"><div style="animation-duration:${sec}s">${lines}</div></div>`;
      } else {
        const lines = raw.split("\n").map((l) => esc2(l)).join("<br>");
        const anim = ["fade", "zoom", "up"].indexOf(it.anim) >= 0 ? " slt-a-" + it.anim : "";
        inner = `<div class="slt-in${anim}" style="${look}">${lines}</div>`;
      }
      return `<div class="sl sl-text" style="background:${bg2 ? `linear-gradient(135deg,${bg},${bg2})` : bg};color:${hexOk(it.color, "#ffffff")};text-align:${al};align-items:${va}">${inner}</div>`;
    }
    const SG = () => (state && state.content || {}).signage || {};
    function bdTime(v) {
      const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(v || ""));
      return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - 6, +m[5]) : null;
    }
    const offerEnd = () => bdTime((SG().offer || {}).until);
    const offerOn = () => {
      const e = offerEnd();
      return e == null || now() < e;
    };
    const productById = (id) => (SG().products || []).filter((x) => x && x.id === id)[0] || null;
    const inr = (n) => {
      const v = String(Math.round(Math.abs(Number(n) || 0)));
      const last = v.slice(-3), rest = v.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
      return num((rest ? rest + "," : "") + last);
    };
    const tk = (n) => "\u09F3 " + inr(n);
    function priceOf(p) {
      const price = Number(p.price) || 0, off = Number(p.offerPrice) || 0;
      const sale = offerOn() && off && (!price || off < price) ? off : price || off;
      const pct = price && sale < price ? Math.round((1 - sale / price) * 100) : 0;
      const months = Number(p.emiMonths) || 0;
      return { price, sale, pct, emi: months > 1 && sale ? Math.ceil(sale / months) : 0, months };
    }
    const slideProducts = (it) => (it.products || []).map(productById).filter(Boolean);
    function slideOk(it) {
      const ps = slideProducts(it);
      if (it.layout === "compare") return ps.length >= 2;
      if (it.layout === "offers") return ps.length >= 1 && offerOn();
      return ps.length >= 1;
    }
    const pad2 = (n) => num(n < 10 ? "0" + n : String(n));
    function countdownParts(end) {
      let left = Math.max(0, Math.floor((end - now()) / 1e3));
      const d = Math.floor(left / 86400);
      left -= d * 86400;
      const h = Math.floor(left / 3600);
      left -= h * 3600;
      const m = Math.floor(left / 60);
      return [d, h, m, left - m * 60];
    }
    const CD_UNITS = ["\u09A6\u09BF\u09A8", "\u0998\u09A3\u09CD\u099F\u09BE", "\u09AE\u09BF\u09A8\u09BF\u099F", "\u09B8\u09C7\u0995\u09C7\u09A8\u09CD\u09A1"];
    const cdUnits = (end) => countdownParts(end).map((v, i) => `<div class="u"><b>${i ? pad2(v) : num(v)}</b><i>${CD_UNITS[i]}</i></div>`).join("");
    function slideMedia(p, cls) {
      if (p.video) return `<video class="${cls}" muted autoplay loop playsinline data-remote="${esc2(abs(p.video))}" src="${esc2(mediaSrc(p.video))}"></video>`;
      return p.image ? `<img class="${cls}" data-remote="${esc2(abs(p.image))}" src="${esc2(mediaSrc(p.image))}" alt="">` : `<div class="${cls} sl-noimg"></div>`;
    }
    const slideQr = (p, size) => p.link ? `<div class="sl-qr" style="width:${size}px;height:${size}px">${qrSvg(p.link)}</div>` : "";
    function slideHead() {
      const c = state && state.content || {}, sg = SG();
      const name = (tr(sg.title) || tr(c.hotelName) || "") + (sg.showGroup && state && state.floor ? " \xB7 " + state.floor : "");
      return `<div class="sl-head">${c.logo ? `<img class="sl-logo" src="${esc2(abs(c.logo))}" alt="">` : ""}<div class="sl-store">${esc2(name)}</div><div class="sl-clk"><b class="sl-clk-t">${esc2(fmtTime(now()))}</b><span class="sl-clk-d">${esc2(fmtDate(now()))}</span></div></div>`;
    }
    function slideBand(ticker) {
      const o = SG().offer || {}, end = offerEnd();
      const cd = end && offerOn() ? `<div class="sl-cd"><div class="lbl">${esc2(o.title || "\u0985\u09AB\u09BE\u09B0")} \u09B6\u09C7\u09B7 \u09B9\u09A4\u09C7 \u09AC\u09BE\u0995\u09BF${o.note ? `<small>${esc2(o.note)}</small>` : ""}</div>
      <div class="units" data-end="${end}">${cdUnits(end)}</div></div>` : "";
      return cd ? `<div class="sl-band">${cd}</div>` : "";
    }
    function productSlide(it) {
      const p = slideProducts(it)[0], pr = priceOf(p);
      const feats = String(p.features || "").split(/[,،\n]/).map((x) => x.trim()).filter(Boolean).slice(0, 5);
      const band = slideBand();
      return `<div class="sl sl-product${band ? "" : " sl-noband"}">${slideHead()}
      <div class="slp-media">${slideMedia(p, "slp-m")}</div>
      <div class="slp-side">
        ${p.badge ? `<span class="sl-badge">${esc2(p.badge)}</span>` : ""}
        <div class="slp-model">${esc2(p.model || "")}</div>
        ${p.size ? `<div class="slp-size">${esc2(p.size)}</div>` : ""}
        ${feats.length ? `<div class="slp-feats">${feats.map((f) => `<span>${esc2(f)}</span>`).join("")}</div>` : ""}
        ${pr.sale ? `<div class="slp-price">${pr.pct ? `<s>${tk(pr.price)}</s>` : ""}<b>${tk(pr.sale)}</b>${pr.pct ? `<span class="save">\u09B8\u09BE\u09B6\u09CD\u09B0\u09AF\u09BC ${tk(pr.price - pr.sale)} \xB7 ${num(pr.pct)}% \u099B\u09BE\u09A1\u09BC</span>` : ""}</div>` : ""}
        ${pr.emi ? `<div class="slp-emi"><span>\u0995\u09BF\u09B8\u09CD\u09A4\u09BF\u09A4\u09C7 \u09A8\u09BF\u09A8</span><b>\u09AE\u09BE\u09B8\u09C7 \u09AE\u09BE\u09A4\u09CD\u09B0 ${tk(pr.emi)} <small>\xD7 ${num(pr.months)} \u09AE\u09BE\u09B8</small></b>${p.emiNote ? `<i>${esc2(p.emiNote)}</i>` : ""}</div>` : ""}
        ${p.link ? `<div class="slp-qr">${slideQr(p, 170)}<div><b>\u09AC\u09BF\u09B8\u09CD\u09A4\u09BE\u09B0\u09BF\u09A4 \u09A6\u09C7\u0996\u09C1\u09A8</b>\u09AB\u09CB\u09A8\u09C7\u09B0 \u0995\u09CD\u09AF\u09BE\u09AE\u09C7\u09B0\u09BE \u09A6\u09BF\u09AF\u09BC\u09C7 \u09B8\u09CD\u0995\u09CD\u09AF\u09BE\u09A8 \u0995\u09B0\u09C1\u09A8</div></div>` : ""}
      </div>${band}</div>`;
    }
    function compareSlide(it) {
      const ps = slideProducts(it).slice(0, 2);
      const rowsOf = (p) => String(p.specs || "").split("\n").map((l) => l.split(":")).filter((x) => x[0] && x[0].trim() && x.length > 1).slice(0, 5).map((x) => [x[0].trim(), x.slice(1).join(":").trim()]);
      const col = (p, i) => {
        const pr = priceOf(p);
        return `<div class="slc-col slc-${i ? "r" : "l"}${p.badge ? " hot" : ""}">${p.badge ? `<span class="sl-badge">${esc2(p.badge)}</span>` : ""}
        <div class="slc-im">${slideMedia(p, "slc-m")}</div>
        <div class="slc-model">${esc2(p.model || "")}${p.size ? `<em>${esc2(p.size)}</em>` : ""}</div>
        <div class="slc-rows">${rowsOf(p).map((r) => `<div><span>${esc2(r[0])}</span><b>${esc2(r[1])}</b></div>`).join("")}
          ${pr.sale ? `<div class="slc-price"><span>\u09A6\u09BE\u09AE</span><b>${pr.pct ? `<s>${tk(pr.price)}</s> ` : ""}${tk(pr.sale)}</b></div>` : ""}</div>
        <div class="slc-foot">${pr.emi ? `<div class="emi">\u09AE\u09BE\u09B8\u09C7 \u09AE\u09BE\u09A4\u09CD\u09B0<b>${tk(pr.emi)} \xD7 ${num(pr.months)}</b></div>` : "<div></div>"}${slideQr(p, 130)}</div></div>`;
      };
      return `<div class="sl sl-compare">${slideHead()}<div class="slc-title">${esc2(it.title || "\u0995\u09CB\u09A8\u099F\u09BE \u0986\u09AA\u09A8\u09BE\u09B0 \u0998\u09B0\u09C7\u09B0 \u099C\u09A8\u09CD\u09AF?")}<small>\u09AA\u09BE\u09B6\u09BE\u09AA\u09BE\u09B6\u09BF \u09A4\u09C1\u09B2\u09A8\u09BE \u0995\u09B0\u09C1\u09A8</small></div>
      ${col(ps[0], 0)}<div class="slc-vs">VS</div>${col(ps[1], 1)}</div>`;
    }
    function offersSlide(it) {
      const ps = slideProducts(it).slice(0, 3), o = SG().offer || {}, end = offerEnd();
      const best = Math.max.apply(null, ps.map((p) => priceOf(p).pct).concat([0]));
      const card = (p) => {
        const pr = priceOf(p);
        return `<div class="slo-card"><div class="slo-im">${slideMedia(p, "slo-m")}</div>${pr.pct ? `<span class="slo-off">-${num(pr.pct)}%</span>` : ""}
        <div class="slo-b"><div class="slo-model">${esc2(p.model || "")}</div>${p.size ? `<div class="slo-size">${esc2(p.size)}</div>` : ""}
        ${pr.pct ? `<s>${tk(pr.price)}</s>` : ""}${pr.sale ? `<div class="slo-p">${tk(pr.sale)}</div>` : ""}
        ${pr.emi ? `<div class="slo-e">\u09AE\u09BE\u09B8\u09C7 \u09AE\u09BE\u09A4\u09CD\u09B0 <b>${tk(pr.emi)}</b> \xD7 ${num(pr.months)}</div>` : ""}
        ${p.link ? `<div class="slo-q">${slideQr(p, 110)}<span>\u09B8\u09CD\u0995\u09CD\u09AF\u09BE\u09A8 \u0995\u09B0\u09C1\u09A8<br>\u09AC\u09BF\u09B8\u09CD\u09A4\u09BE\u09B0\u09BF\u09A4</span></div>` : ""}</div></div>`;
      };
      return `<div class="sl sl-offers n${ps.length}">${slideHead()}<div class="slo-hero">
        <div class="slo-title">${esc2(it.title || o.title || "\u0986\u099C\u0995\u09C7\u09B0 \u0985\u09AB\u09BE\u09B0")}</div>
        ${best ? `<div class="slo-big">${num(best)}%<small>\u09AA\u09B0\u09CD\u09AF\u09A8\u09CD\u09A4 \u099B\u09BE\u09A1\u09BC</small></div>` : ""}
        ${o.note ? `<div class="slo-note">${esc2(o.note)}</div>` : ""}
        ${end ? `<div class="slo-cd"><div class="t">\u0985\u09AB\u09BE\u09B0 \u09B6\u09C7\u09B7 \u09B9\u09A4\u09C7 \u09AC\u09BE\u0995\u09BF</div><div class="units" data-end="${end}">${cdUnits(end)}</div></div>` : ""}
      </div><div class="slo-grid">${ps.map(card).join("")}</div></div>`;
    }
    const showroomSlideHtml = (it) => it.layout === "compare" ? compareSlide(it) : it.layout === "offers" ? offersSlide(it) : productSlide(it);
    function fitSlide(wrap) {
      const box = wrap.firstElementChild;
      const W = wrap.clientWidth || window.innerWidth, H = wrap.clientHeight || window.innerHeight;
      const port = H > W * 1.2;
      if (box && box.classList) box.classList.toggle("sl-port", port);
      const bw = port ? 1080 : 1920, bh = port ? 1920 : 1080;
      const k = Math.min(W / bw, H / bh);
      if (box) box.style.transform = `translate(${Math.round((W - bw * k) / 2)}px,${Math.round((H - bh * k) / 2)}px) scale(${k})`;
    }
    function slideTick() {
      const list = document.querySelectorAll(".pl-slide");
      if (!list.length) return;
      Array.prototype.forEach.call(document.querySelectorAll(".pl-slide .units[data-end]"), (u) => {
        const h = cdUnits(Number(u.getAttribute("data-end")));
        if (u.innerHTML !== h) u.innerHTML = h;
      });
      Array.prototype.forEach.call(document.querySelectorAll(".pl-slide .sl-clk-t"), (e) => {
        e.textContent = fmtTime(now());
      });
    }
    if (window.addEventListener) window.addEventListener("resize", () => Array.prototype.forEach.call(document.querySelectorAll(".pl-slide"), fitSlide));
    function freezeVideo(v) {
      const hidden = v.classList.contains("pl-wait");
      try {
        const w = v.videoWidth, h = v.videoHeight;
        if (hidden || !w || !h || !v.parentNode) throw new Error("no frame");
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        c.getContext("2d").drawImage(v, 0, 0, w, h);
        c.className = "pl-media";
        c.style.cssText = v.style.cssText;
        c.style.animation = "none";
        v.parentNode.replaceChild(c, v);
      } catch (e) {
        if (v.parentNode) v.parentNode.removeChild(v);
      }
      try {
        v.onended = null;
        v.onerror = null;
        v.pause();
        v.removeAttribute("src");
        v.load();
      } catch (e) {
      }
    }
    function smartFit(el, st, isVideo, always) {
      const apply = () => {
        const w = isVideo ? el.videoWidth : el.naturalWidth, h = isVideo ? el.videoHeight : el.naturalHeight;
        const W = st.clientWidth, H = st.clientHeight;
        if (!w || !h || !W || !H || !el.parentNode) return;
        const r = w / h / (W / H);
        if (!always && r < 1.05 && r > 0.952) return;
        el.style.objectFit = "contain";
        el.style.background = "transparent";
        if (isVideo || el.getAttribute("data-bg")) return;
        el.setAttribute("data-bg", "1");
        const bg = document.createElement("img");
        bg.className = "pl-media pl-bg";
        bg.src = el.src;
        st.insertBefore(bg, el);
      };
      if (isVideo) el.addEventListener("loadedmetadata", apply);
      else if (el.complete && el.naturalWidth) apply();
      else el.addEventListener("load", apply);
    }
    function billDesc(l) {
      if (lang !== "en") return l.desc;
      if (l.kind === "room") return `Room rent \u2014 ${l.qty} night${Number(l.qty) === 1 ? "" : "s"}`;
      if (l.kind === "order" && l.en) return l.en;
      return l.desc;
    }
    function webSrc(u) {
      const s = String(u || "");
      if (!/^https?:\/\//i.test(s)) return "about:blank";
      const m = /(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i.exec(s);
      if (!m) return s;
      const id = m[1];
      return `https://www.youtube.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&controls=0&playsinline=1&rel=0&modestbranding=1&iv_load_policy=3`;
    }
    const BLANK_POSTER = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
    function nextItem(p) {
      clearTimeout(p.timer);
      const st = document.getElementById(p.stage);
      if (!st) return;
      const list = p.items;
      const next = () => nextItem(p);
      if (!list.length) {
        st.innerHTML = p.emptyText ? `<div class="pl-empty">${esc2(p.emptyText)}</div>` : "";
        return;
      }
      const ok = (x) => inDates(x) && (x.type !== "slide" || slideOk(x));
      let tries = 0;
      do {
        p.idx = (p.idx + 1) % list.length;
        tries++;
      } while (tries < list.length && !ok(list[p.idx]));
      const it = list[p.idx];
      if (!ok(it)) {
        st.innerHTML = p.emptyText ? `<div class="pl-empty">${esc2(p.emptyText)}</div>` : "";
        p.timer = setTimeout(next, 3e4);
        return;
      }
      playStart(p, it);
      const dated = list.some((x) => x.from || x.to);
      let el;
      if (it.type === "web") {
        el = document.createElement("iframe");
        el.setAttribute("frameborder", "0");
        el.setAttribute("scrolling", "no");
        el.setAttribute("allow", "autoplay; encrypted-media; picture-in-picture");
        el.src = webSrc(it.url);
        p.timer = setTimeout(next, Math.max(5, Number(it.duration) || 30) * 1e3);
      } else if (it.type === "slide" || it.type === "text" || it.type === "tpl") {
        el = document.createElement("div");
        if (it.type === "tpl") ensureTplCss(document);
        el.innerHTML = it.type === "text" ? textSlideHtml(it) : it.type === "tpl" ? tplHtml(it, mediaSrc, abs) : showroomSlideHtml(it);
        el.className = "pl-slide";
        Array.prototype.forEach.call(el.querySelectorAll("[data-remote]"), (m) => {
          m.onerror = () => {
            const r = m.getAttribute("data-remote");
            if (isLocal(m.src) && r) {
              localBroken = true;
              localBrokenAt = Date.now();
              m.src = r;
            }
          };
        });
        p.timer = setTimeout(next, Math.max(5, Number(it.duration) || 12) * 1e3);
      } else if (it.type === "video" && nvUse(it)) {
        el = document.createElement("div");
        el.className = "pl-media pl-wait pl-native";
        el.setAttribute("data-nv", p.stage);
        el.style.setProperty("background", "transparent", "important");
        if (Number(it.duration) > 0) p.timer = setTimeout(next, Number(it.duration) * 1e3);
        else if (list.length > 1) p.timer = setTimeout(next, 20 * 6e4);
      } else if (it.type === "video") {
        el = document.createElement("video");
        el.setAttribute("playsinline", "");
        el.setAttribute("poster", BLANK_POSTER);
        el.className = "pl-media pl-wait";
        el.autoplay = true;
        el.muted = !p.opts.sound;
        const src = mediaSrc(it.url);
        if (list.length === 1 && src !== abs(it.url)) el.loop = true;
        el.onended = next;
        el.onerror = () => {
          if (isLocal(el.src)) {
            localBroken = true;
            localBrokenAt = Date.now();
            el.loop = false;
            el.src = abs(it.url);
            const pp = el.play && el.play();
            if (pp && pp.catch) pp.catch(() => {
            });
            return;
          }
          p.timer = setTimeout(next, 3e3);
        };
        el.src = src;
        const pr = el.play && el.play();
        if (pr && pr.catch) pr.catch(() => {
          el.muted = true;
          el.play().catch(() => {
          });
        });
        if (Number(it.duration) > 0) p.timer = setTimeout(next, Number(it.duration) * 1e3);
        else if (list.length > 1) p.timer = setTimeout(next, 20 * 6e4);
      } else {
        el = document.createElement("img");
        el.onerror = () => {
          if (isLocal(el.src)) {
            localBroken = true;
            el.src = abs(it.url);
            return;
          }
          const st2 = document.getElementById(p.stage);
          if (st2) st2.insertAdjacentHTML("beforeend", `<div class="pl-empty">${esc2(t("mediaFail"))}</div>`);
          clearTimeout(p.timer);
          p.timer = setTimeout(() => {
            if (list.length > 1) next();
            else {
              p.key = "";
              renderPlayerHome();
            }
          }, list.length > 1 ? 3e3 : 3e4);
        };
        el.src = mediaSrc(it.url);
        if (list.length > 1) p.timer = setTimeout(next, Math.max(3, Number(it.duration) || 10) * 1e3);
      }
      if (it.type !== "slide" && it.type !== "text" && it.type !== "tpl") el.className = it.type === "video" && el.classList.contains("pl-wait") ? "pl-media pl-wait" : "pl-media";
      if (dated && !p.timer && it.type !== "video") p.timer = setTimeout(next, 6e4);
      if (p.opts.align && it.type !== "web") el.style.objectPosition = p.opts.align;
      if (p === players.main) homeEl.classList.toggle("pl-has-slide", it.type === "slide" || it.type === "tpl");
      const native = !!(el.getAttribute && el.getAttribute("data-nv"));
      el.style.objectFit = p.opts.fit === "contain" ? "contain" : p.opts.fit === "stretch" ? "fill" : "cover";
      if (!native && it.type !== "slide" && it.type !== "text" && it.type !== "tpl" && it.type !== "web" && p.opts.fit !== "fill" && p.opts.fit !== "stretch") smartFit(el, st, it.type === "video", p.opts.fit === "contain");
      if (it.type === "video") Array.prototype.slice.call(st.children).forEach((o) => {
        if (o.tagName === "VIDEO") freezeVideo(o);
      });
      const old = Array.prototype.slice.call(st.children);
      st.appendChild(el);
      if (it.type === "slide" || it.type === "text" || it.type === "tpl") fitSlide(el);
      const dropOld = () => old.forEach((o) => {
        Array.prototype.forEach.call(o.tagName === "VIDEO" ? [o] : o.querySelectorAll("video"), (v) => {
          try {
            v.pause();
            v.removeAttribute("src");
            v.load();
          } catch (e) {
          }
        });
        if (o.parentNode) o.parentNode.removeChild(o);
      });
      if (native) {
        const id = p.stage, src = mediaSrc(it.url);
        const fit = p.opts.fit === "contain" ? "contain" : p.opts.fit === "stretch" ? "stretch" : p.opts.fit === "fill" ? "cover" : "smart";
        const loop = list.length === 1 && src !== abs(it.url);
        let shown = false, url = src;
        const show = () => {
          if (shown || !el.parentNode) return;
          shown = true;
          el.classList.remove("pl-wait");
          nvSync();
          setTimeout(dropOld, 250);
        };
        const fallback = () => {
          NV.bad[it.url] = true;
          clearTimeout(p.timer);
          next();
        };
        NV.handlers[id] = {
          playing: () => {
            if (p.el === el) show();
          },
          ended: () => {
            if (p.el === el) {
              clearTimeout(p.timer);
              next();
            }
          },
          error: (code) => {
            if (p.el !== el) return;
            if (code >= 2e3 && code < 3e3 && isLocal(url)) {
              localBroken = true;
              localBrokenAt = Date.now();
              url = abs(it.url);
              nvStart(id, el, url, false, !p.opts.sound, fit);
              return;
            }
            if (code === 4001 || code === 4004) {
              const others = Object.keys(NV.playing).filter((k) => NV.playing[k] && k !== id).length + playingVideos();
              if (others >= 1 && (vidLimit == null || others < vidLimit)) {
                vidLimit = others;
                store.set("vidLimit", vidLimit);
                setTimeout(sendStatus, 500);
              }
              clearTimeout(p.timer);
              p.timer = setTimeout(next, list.length > 1 ? 3e3 : 15e3);
              return;
            }
            fallback();
          }
        };
        if (!nvStart(id, el, url, loop, !p.opts.sound, fit)) fallback();
        setTimeout(() => {
          if (!shown && p.el === el && el.parentNode) fallback();
        }, 15e3);
      } else if (it.type === "video") {
        let shown = false, tries2 = 0;
        const playingNow = () => !el.paused && el.readyState >= 2 && el.currentTime > 0;
        const show = () => {
          if (shown || !el.parentNode) return;
          shown = true;
          el.classList.remove("pl-wait");
          setTimeout(dropOld, 250);
        };
        el.addEventListener("playing", () => setTimeout(() => {
          if (playingNow()) show();
        }, 150));
        el.addEventListener("timeupdate", () => {
          if (!shown && playingNow()) show();
        });
        const check = () => {
          if (shown || !el.parentNode || p.el !== el) return;
          if (playingNow()) {
            show();
            return;
          }
          tries2++;
          if (tries2 === 2) noteVideoStuck(el);
          if (list.length > 1 && tries2 >= 2) {
            clearTimeout(p.timer);
            dropOldHidden();
            next();
            return;
          }
          try {
            el.load();
            const pp = el.play && el.play();
            if (pp && pp.catch) pp.catch(() => {
            });
          } catch (e) {
          }
          setTimeout(check, Math.min(6e4, 8e3 * tries2));
        };
        const dropOldHidden = () => {
          try {
            el.pause();
            el.removeAttribute("src");
            el.load();
          } catch (e) {
          }
          if (el.parentNode) el.parentNode.removeChild(el);
        };
        setTimeout(check, 6e3);
        let stuck = 0;
        el.addEventListener("waiting", () => {
          clearTimeout(stuck);
          stuck = setTimeout(() => {
            if (el.parentNode && !playingNow()) {
              el.classList.add("pl-wait");
              shown = false;
              check();
            }
          }, 5e3);
        });
        el.addEventListener("playing", () => {
          clearTimeout(stuck);
          el.classList.remove("pl-wait");
        });
      } else setTimeout(dropOld, 900);
      p.el = el;
      const cap = document.getElementById(p.cap);
      if (cap) cap.innerHTML = it.title && it.type !== "tpl" ? `<span>${esc2(it.title)}</span>` : "";
      const dots = p.dots && document.getElementById(p.dots);
      if (dots) dots.innerHTML = list.length > 1 ? list.map((_, i) => `<i class="${i === p.idx ? "on" : ""}"></i>`).join("") : "";
    }
    const SPLIT_HTML = '<div class="sp-wrap"><div class="sp-head" id="sp-head"></div><div class="sp-body"><div class="sp-main"><div id="pl-stage"></div><div id="pl-cap"></div></div><div class="sp-side"><div id="sp-side"></div><div id="sp-side-cap"></div><div class="sp-dots" id="sp-dots"></div></div></div><div class="sp-notice hidden" id="sp-notice"><span id="sp-notice-t"></span></div></div>';
    const PORTRAIT_HTML = '<div class="sp-wrap"><div class="sp-head" id="sp-head"></div><div class="sp-body"><div class="sp-main"><div id="pl-stage"></div><div id="pl-cap"></div></div><div class="sp-row"><div class="sp-side"><div id="sp-side"></div><div id="sp-side-cap"></div><div class="sp-dots" id="sp-dots"></div></div><div class="sp-third"><div id="sp-third"></div><div id="sp-third-cap"></div><div class="sp-dots" id="sp-third-dots"></div></div></div></div><div class="sp-notice hidden" id="sp-notice"><span id="sp-notice-t"></span></div></div>';
    const hexOk = (v, d) => /^#[0-9a-f]{6}$/i.test(String(v || "")) ? v : d;
    const inkFor = (hex) => {
      const n = parseInt(hex.slice(1), 16);
      return ((n >> 16) * 299 + (n >> 8 & 255) * 587 + (n & 255) * 114) / 1e3 > 150 ? "#1b1b1b" : "#ffffff";
    };
    const noticeLines = () => String(((state && state.content || {}).signage || {}).notice || "").split("\n").map((x) => x.trim()).filter(Boolean);
    function renderSplit(c, sg, pl) {
      const head2 = hexOk(sg.headColor, "#0b5cab"), note = hexOk(sg.noticeColor, "#ffcc00");
      const root = document.documentElement.style;
      root.setProperty("--sp-head", head2);
      root.setProperty("--sp-head-ink", inkFor(head2));
      root.setProperty("--sp-notice", note);
      root.setProperty("--sp-notice-ink", inkFor(note));
      const name = (tr(sg.title) || tr(c.hotelName) || "") + (sg.showGroup && state.floor ? " \xB7 " + state.floor : "");
      const hh = `${c.logo ? `<img class="sp-logo" src="${esc2(abs(c.logo))}" alt="">` : ""}<div class="sp-name">${esc2(name)}</div>${sg.clock !== false ? '<span class="wx" id="wx"></span><div class="sp-clk"><div id="clk-t"></div><div id="clk-d"></div></div>' : ""}`;
      const hEl = $("#sp-head");
      if (hEl.getAttribute("data-h") !== hh) {
        hEl.innerHTML = hh;
        hEl.setAttribute("data-h", hh);
      }
      hEl.classList.toggle("hidden", sg.header === false);
      const lists = sg.playlists || [];
      const side = lists.filter((x) => x.id === sg.sidePlaylist)[0];
      const sideItems = side ? expandItems(side.items) : [];
      const third = sg.layout === "portrait" ? lists.filter((x) => x.id === sg.thirdPlaylist)[0] : null;
      const thirdItems = third ? expandItems(third.items) : [];
      homeEl.classList.toggle("sp-noside", !sideItems.length);
      homeEl.classList.toggle("sp-nothird", !thirdItems.length);
      playItems(players.main, pl ? pl.items : [], { sound: !!sg.sound, fit: sg.fit }, t("noMedia"));
      if (sideItems.length) playItems(players.side, sideItems, { sound: false, fit: sg.sideFit }, "");
      else stopPlayback(players.side);
      if (thirdItems.length) playItems(players.third, thirdItems, { sound: false, fit: sg.sideFit }, "");
      else stopPlayback(players.third);
      noticeTick(true);
    }
    const pc = (v) => Math.max(0, Math.min(100, Number(v) || 0));
    const zid = (z) => "zn-" + String(z.id || "").replace(/[^a-zA-Z0-9_-]/g, "");
    function customLayout(sg) {
      const id = String(sg.layout || "").slice(7);
      const lay = (sg.layouts || []).filter((l) => l && l.id === id)[0] || null;
      if (!lay) return null;
      const me = String(cfg.room || ""), grp = String(state && state.floor || "");
      let any = false;
      const zones = (lay.zones || []).map((z) => {
        const per = z.per || {}, o = per[me] || grp && per[grp];
        if (!o) return z;
        any = true;
        const c = {};
        for (const k in z) c[k] = z[k];
        ["playlist", "url", "text"].forEach((k) => {
          if (o[k]) c[k] = o[k];
        });
        return c;
      });
      if (!any) return lay;
      const l2 = {};
      for (const k in lay) l2[k] = lay[k];
      l2.zones = zones;
      return l2;
    }
    const customKey = (lay) => JSON.stringify([lay.id, lay.bg, lay.orient, (lay.zones || []).map((z) => [z.id, z.kind, z.x, z.y, z.w, z.h, z.z, z.url])]);
    function customHtml(lay) {
      const zs = (lay.zones || []).slice().sort((a, b) => (Number(a.z) || 0) - (Number(b.z) || 0));
      return `<div id="zn-root" class="zn-root" style="background:${hexOk(lay.bg, "#000000")}">` + zs.map((z) => {
        const st = `left:${pc(z.x)}%;top:${pc(z.y)}%;width:${pc(z.w)}%;height:${pc(z.h)}%;z-index:${(Number(z.z) || 0) + 1}`;
        if (z.kind === "playlist") return `<div class="zn" style="${st}"><div class="zn-stage" id="${zid(z)}"></div><div class="zn-cap" id="${zid(z)}-cap"></div></div>`;
        if (z.kind === "web") return `<div class="zn" style="${st}"><iframe class="zn-web" frameborder="0" scrolling="no" allow="autoplay; encrypted-media" src="${esc2(webSrc(z.url))}"></iframe></div>`;
        return `<div class="zn zn-w" id="${zid(z)}" style="${st}"></div>`;
      }).join("") + "</div>";
    }
    function renderCustom(sg, lay, pl) {
      const lists = sg.playlists || [];
      (lay.zones || []).forEach((z) => {
        if (z.kind !== "playlist") return;
        const id = zid(z);
        const p = zonePlayers[id] || (zonePlayers[id] = mkPlayer(id, id + "-cap", ""));
        const list = z.playlist === "own" ? { items: z.items || [] } : !z.playlist || z.playlist === "auto" ? pl : lists.filter((x) => x.id === z.playlist)[0];
        playItems(p, list ? list.items : [], { sound: !!z.sound, fit: z.fit || sg.fit, align: z.align || "" }, "");
      });
      widgetTick();
    }
    function localTime(v) {
      const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(String(v || ""));
      return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) - BD_MS : NaN;
    }
    const UNITS = { bn: ["\u09A6\u09BF\u09A8", "\u0998\u09A3\u09CD\u099F\u09BE", "\u09AE\u09BF\u09A8\u09BF\u099F", "\u09B8\u09C7\u0995\u09C7\u09A8\u09CD\u09A1"], en: ["days", "hrs", "min", "sec"] };
    function prayerTimes(ts, lat, lon) {
      const d = bdDate(ts), rad = Math.PI / 180;
      const jd = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5 + 24405875e-1 - lon / 360;
      const n = jd - 2451545, g = (357.529 + 0.98560028 * n) * rad, q = 280.459 + 0.98564736 * n;
      const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad, e = (23.439 - 36e-8 * n) * rad;
      const dec = Math.asin(Math.sin(e) * Math.sin(L));
      const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / rad / 15;
      const eqt = q / 15 - (ra % 24 + 24) % 24, eq = ((eqt + 12) % 24 + 24) % 24 - 12;
      const noon = 12 + 6 - lon / 15 - eq, phi = lat * rad;
      const hourAngle = (alt) => Math.acos((Math.sin(alt * rad) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec))) / rad / 15;
      const asrAlt = Math.atan(1 / (2 + Math.tan(Math.abs(phi - dec)))) / rad;
      const h = (x) => Math.round(x * 60);
      return {
        fajr: h(noon - hourAngle(-18)),
        sunrise: h(noon - hourAngle(-0.833)),
        dhuhr: h(noon) + 1,
        asr: h(noon + hourAngle(asrAlt)),
        maghrib: h(noon + hourAngle(-0.833)) + 1,
        isha: h(noon + hourAngle(-18))
      };
    }
    const PRAYERS = [["fajr", "\u09AB\u099C\u09B0", "Fajr", "af"], ["dhuhr", "\u09AF\u09CB\u09B9\u09B0", "Dhuhr", "ad"], ["asr", "\u0986\u09B8\u09B0", "Asr", "aa"], ["maghrib", "\u09AE\u09BE\u0997\u09B0\u09BF\u09AC", "Maghrib", "am"], ["isha", "\u098F\u09B6\u09BE", "Isha", "ai"]];
    const hhmm = (m) => {
      const h = Math.floor(m / 60) % 24, mm = m % 60;
      return num(String((h + 11) % 12 + 1) + ":" + String(mm).padStart(2, "0"));
    };
    let qSeen = "";
    function chime() {
      try {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return;
        const c = chime.c || (chime.c = new C());
        if (c.resume) c.resume();
        [[880, 0], [660, 0.32]].forEach(([f, at]) => {
          const o = c.createOscillator(), g = c.createGain();
          o.frequency.value = f;
          o.connect(g);
          g.connect(c.destination);
          const t0 = c.currentTime + at;
          g.gain.setValueAtTime(1e-4, t0);
          g.gain.exponentialRampToValueAtTime(0.4, t0 + 0.03);
          g.gain.exponentialRampToValueAtTime(1e-4, t0 + 0.6);
          o.start(t0);
          o.stop(t0 + 0.65);
        });
      } catch (e) {
      }
    }
    function widgetHtml(z) {
      const box = (cls, inner) => `<div class="zw ${cls}" style="color:${hexOk(z.color, "#ffffff")};${z.bg ? "background:" + hexOk(z.bg, "#000000") + ";" : ""}">${inner}</div>`;
      if (z.kind === "prayer") {
        const pl = weatherPlace() || { lat: 23.8103, lon: 90.4125 };
        const tm = prayerTimes(now(), pl.lat, pl.lon), d = bdDate(now()), cur = d.getHours() * 60 + d.getMinutes();
        const rows = PRAYERS.map(([k, bn, en, a]) => [k, k === "dhuhr" && d.getDay() === 5 ? LG() === "bn" ? "\u099C\u09C1\u09AE\u09BE" : "Jumuah" : LG() === "bn" ? bn : en, tm[k] + (Number(z[a]) || 0)]);
        const nx = rows.filter((r) => r[2] > cur)[0] || null;
        let left = "";
        if (nx) {
          const m = nx[2] - cur;
          left = LG() === "bn" ? `${nx[1]} ${m >= 60 ? num(Math.floor(m / 60)) + " \u0998\u09A3\u09CD\u099F\u09BE " : ""}${num(m % 60)} \u09AE\u09BF\u09A8\u09BF\u099F \u09AA\u09B0` : `${nx[1]} in ${m >= 60 ? Math.floor(m / 60) + " h " : ""}${m % 60} min`;
        }
        return box("zw-prayer", `<div class="pr-h">${LG() === "bn" ? "\u09A8\u09BE\u09AE\u09BE\u099C\u09C7\u09B0 \u09B8\u09AE\u09AF\u09BC" : "Prayer times"}</div>` + rows.map((r) => `<div class="pr-r ${nx && nx[0] === r[0] ? "pr-next" : ""}"><span>${esc2(r[1])}</span><b>${hhmm(r[2])}</b></div>`).join("") + (left ? `<div class="pr-left">${esc2(left)}</div>` : ""));
      }
      if (z.kind === "queue") {
        const q = state && state.queue || { counters: [] }, cs = q.counters || [];
        const pick = z.counter ? cs.filter((c) => c.id === z.counter) : cs;
        const call = q.call && (!z.counter || q.call.counter === z.counter) ? q.call : null;
        const main = call ? cs.filter((c) => c.id === call.counter)[0] : pick[0];
        const tok = (c) => c && c.now ? (q.prefix || "") + num(c.now) : "\u2014";
        const others = z.counter ? [] : cs.filter((c) => c !== main);
        return box("zw-queue", `<div class="qu-h">${LG() === "bn" ? "\u099F\u09CB\u0995\u09C7\u09A8 \u09A8\u09AE\u09CD\u09AC\u09B0" : "Token"}</div><div class="qu-n">${esc2(tok(main))}</div><div class="qu-c">${main ? "\u279C " + esc2(main.name) : ""}</div>` + (others.length ? `<div class="qu-o">${others.map((c) => `<span><i>${esc2(c.name)}</i><b>${esc2(tok(c))}</b></span>`).join("")}</div>` : ""));
      }
      if (z.kind === "clock") return box("zw-clock", `<b>${fmtTime(now())}</b>${z.date !== false ? `<span>${esc2(fmtDate(now()))}</span>` : ""}`);
      if (z.kind === "weather") {
        const place = weatherPlace();
        const fresh = weather && place && Math.abs(weather.lat - place.lat) < 0.01 && Math.abs(weather.lon - place.lon) < 0.01 && Date.now() - weather.at < 3 * 3600 * 1e3;
        return box("zw-weather", fresh ? `<b>${weatherIcon(weather.code)} ${num(Math.round(weather.temp))}\xB0C</b><span>${esc2(tr(place.city))}</span>` : "<b>\u2014</b>");
      }
      if (z.kind === "countdown") {
        const left = Math.floor((localTime(z.until) - now()) / 1e3);
        if (!(left > 0)) return box("zw-cd", `<div class="t">${esc2(z.done || z.text || "")}</div>`);
        const u = UNITS[LG()] || UNITS.en, v = [Math.floor(left / 86400), Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60];
        return box("zw-cd", `${z.text ? `<div class="t">${esc2(z.text)}</div>` : ""}<div class="us">${v.map((n, i) => `<div class="u"><b>${num(String(n).padStart(2, "0"))}</b><i>${u[i]}</i></div>`).join("")}</div>`);
      }
      if (z.kind === "qr") return box("zw-qr", `<div class="zw-qrbox">${qrSvg(z.url || "")}</div>${z.text ? `<div class="zw-qrcap">${esc2(z.text)}</div>` : ""}`);
      if (z.kind === "text") {
        const txt = String(z.text || "");
        const look = `${fontCss(z.font)}${z.weight === "400" ? "font-weight:400;" : ""}${z.italic ? "font-style:italic;" : ""}${z.shadow ? "text-shadow:0 3px 12px rgba(0,0,0,.6);" : ""}`;
        const k = (SPEED[z.speed] || SPEED.normal) / SPEED.normal;
        return box(
          "zw-text zw-" + (z.scroll ? "scroll" : "still") + (z.scroll && z.dir === "ltr" ? " zw-ltr" : "") + " zw-al-" + (["left", "right"].indexOf(z.align) >= 0 ? z.align : "center"),
          z.scroll ? `<span style="${look}animation-duration:${Math.max(5, Math.round(txt.length / 4 / k))}s">${esc2(txt.replace(/\n/g, "   \xB7   "))}</span>` : `<span style="${look}">${esc2(txt)}</span>`
        );
      }
      return "";
    }
    const FONT = { clock: [0.42, 0.17], weather: [0.34, 0.13], countdown: [0.26, 0.075], qr: [0.12, 0.1], text: [0.34, 1], prayer: [0.085, 0.085], queue: [0.13, 0.11] };
    function widgetTick() {
      if (!document.getElementById("zn-root")) return;
      const lay = customLayout(sgEff());
      if (!lay) return;
      (lay.zones || []).forEach((z) => {
        if (z.kind === "playlist" || z.kind === "web") return;
        if (z.kind === "queue") {
          const c = state && state.queue && state.queue.call, k = c ? c.counter + ":" + c.number + ":" + c.at : "";
          if (k && qSeen && k !== qSeen) chime();
          qSeen = k || qSeen || "-";
        }
        const el = document.getElementById(zid(z));
        if (!el) return;
        const html = widgetHtml(z);
        if (el.getAttribute("data-h") !== html) {
          el.innerHTML = html;
          el.setAttribute("data-h", html);
        }
        const h = el.clientHeight, w = el.clientWidth, f = FONT[z.kind] || [0.3, 0.12];
        const still = z.kind === "text" && !z.scroll ? Math.max(1, String(z.text || "").split("\n").length) : 1;
        const root = document.getElementById("zn-root"), design = lay.orient === "portrait" ? 1920 : 1080;
        const size = Number(z.px) > 0 ? Math.max(1, Number(z.px) * (root && root.clientHeight || design) / design) : Math.max(8, Math.min(h * f[0] / (still > 1 ? still * 0.85 : 1), w * f[1])) * (Number(z.scale) || 1);
        el.style.fontSize = Math.round(size) + "px";
        if (z.kind === "queue" || z.kind === "prayer") {
          const inner = el.firstElementChild, tall = () => {
            let t2 = 0;
            for (let i = 0; inner && i < inner.children.length; i++) t2 += inner.children[i].offsetHeight;
            return t2;
          };
          let fs = size;
          for (let i = 0; i < 14 && inner && tall() > h * 0.9 && fs > 8; i++) {
            fs *= 0.9;
            el.style.fontSize = Math.round(fs) + "px";
          }
        }
        const q = el.querySelector(".zw-qrbox");
        if (q) {
          const s2 = Math.round(Math.min(h * (z.text ? 0.72 : 0.9), w * 0.9));
          q.style.width = s2 + "px";
          q.style.height = s2 + "px";
        }
      });
    }
    let noticeIdx = -1;
    function noticeTick(force) {
      const box = $("#sp-notice");
      if (!box) return;
      const lines = noticeLines();
      box.classList.toggle("hidden", !lines.length);
      if (!lines.length) return;
      const sg = SG(), mode = sg.noticeMode === "rtl" || sg.noticeMode === "ltr" ? sg.noticeMode : "";
      const tEl0 = $("#sp-notice-t");
      if (mode) {
        const text = lines.join("      \xB7      ");
        const fs = parseFloat(getComputedStyle(tEl0).fontSize) || 30, w = box.clientWidth || window.innerWidth;
        const pxs = (SPEED[sg.noticeSpeed] || SPEED.normal) * (window.innerWidth / 1920);
        const sec = Math.max(4, Math.round((text.length * fs * 0.55 + w) / pxs));
        const key = mode + "|" + sec + "|" + text;
        if (tEl0.getAttribute("data-k") === key) return;
        tEl0.setAttribute("data-k", key);
        box.classList.add("sp-mq");
        tEl0.textContent = text;
        tEl0.className = "mq" + (mode === "ltr" ? " ltr" : "");
        tEl0.style.animationDuration = sec + "s";
        tEl0.style.webkitAnimationDuration = sec + "s";
        noticeIdx = -1;
        return;
      }
      if (tEl0.getAttribute("data-k")) {
        tEl0.removeAttribute("data-k");
        tEl0.style.animationDuration = "";
        tEl0.style.webkitAnimationDuration = "";
        box.classList.remove("sp-mq");
        tEl0.textContent = "";
      }
      const i = Math.floor(Date.now() / 8e3) % lines.length;
      if (i === noticeIdx && !force) return;
      noticeIdx = i;
      const tEl = $("#sp-notice-t");
      if (tEl.textContent !== lines[i]) {
        tEl.textContent = lines[i];
        tEl.className = "";
        void tEl.offsetWidth;
        tEl.className = "in";
      }
    }
    let identifyUntil = 0;
    function screenLabel() {
      if (!document.body) return;
      let el = document.getElementById("scrnum");
      if (!el) {
        el = document.createElement("div");
        el.id = "scrnum";
        document.body.appendChild(el);
      }
      const word = KIND() === "hotel" ? "ROOM" : "SCREEN";
      const room = esc2(String(cfg.room || "\u2014"));
      const big = Date.now() < identifyUntil;
      const small = !big && KIND() !== "hotel" && !!SG().showNumber;
      const html = big ? `<b>${word} ${room}</b>${state && state.floor ? `<span>${esc2(String(state.floor))}</span>` : ""}` : small ? `${word} ${room}` : "";
      const cls = big ? "big" : small ? "small" : "";
      if (el.className !== cls) el.className = cls;
      if (el.innerHTML !== html) el.innerHTML = html;
    }
    function renderPlayerHome() {
      const kind = KIND();
      screenLabel();
      mediaSync();
      if (!powerOn) {
        stopPlayback();
        return;
      }
      if (gateTick()) {
        stopPlayback();
        return;
      }
      const c = state && state.content || {};
      const sg = kind === "signage" ? sgEff() : c.signage || {};
      const lay = kind === "signage" && String(sg.layout || "").indexOf("custom:") === 0 ? customLayout(sg) : null;
      const portrait = !lay && kind === "signage" && sg.layout === "portrait";
      const split = !lay && kind === "signage" && (sg.layout === "split" || portrait);
      const turnable = lay ? lay.orient === "portrait" : !split || portrait;
      const rot = kind === "signage" && turnable && (sg.rotate === "90" || sg.rotate === "270") ? sg.rotate : "";
      if (document.documentElement.getAttribute("data-rot") !== rot) {
        document.documentElement.setAttribute("data-rot", rot);
        homeKind = "";
      }
      document.documentElement.style.setProperty("--pu", (Math.min(window.innerWidth, window.innerHeight) / 100).toFixed(2) + "px");
      const want = kind + (lay ? ":custom:" + customKey(lay) : portrait ? ":portrait" : split ? ":split" : "");
      if (homeKind !== want || !(lay ? $("#zn-root") : $("#pl-stage"))) {
        stopPlayback();
        Object.keys(zonePlayers).forEach((k) => {
          delete zonePlayers[k];
        });
        homeKind = want;
        homeEl.className = "pl-home pl-" + kind + (split ? " pl-split" : "") + (portrait ? " pl-portrait" : "") + (lay ? " pl-custom" : "");
        homeEl.innerHTML = lay ? customHtml(lay) : portrait ? PORTRAIT_HTML : split ? SPLIT_HTML : '<div id="pl-stage"></div><div id="pl-cap"></div><div id="pl-over"></div>';
      }
      if (document.body) document.body.classList.toggle("sp-on", split);
      if (kind === "signage") {
        const pl = signagePlaylist();
        if (lay) renderCustom(sg, lay, pl);
        else if (split) renderSplit(c, sg, pl);
        else {
          $("#pl-over").innerHTML = sg.clock === false ? "" : `<div class="pl-clock"><span class="wx" id="wx"></span><span id="clk-t"></span></div>`;
          playItems(players.main, pl ? pl.items : [], { sound: !!sg.sound, fit: sg.fit, align: sg.align || "" }, t("noMedia"));
        }
      } else {
        const over = $("#pl-over");
        const sr = c.showroom || {};
        const menuOpen = !!($("#sr-menu") && !$("#sr-menu").classList.contains("hidden"));
        over.innerHTML = showroomOverlay(c, sr) + srMenuHtml(menuOpen);
        playItems(players.main, sr.playlist || [], { sound: sr.sound !== false, fit: sr.fit }, t("noDemo"));
        if (menuOpen) {
          focused = null;
          ensureFocus('[data-act="srexplore"]');
        }
      }
      tickClock();
    }
    function showroomOverlay(c, sr) {
      const m = (sr.screens || {})[String(cfg.room)] || {};
      const feats = String(m.features || "").split(/[,،\n]/).map((x) => x.trim()).filter(Boolean).slice(0, 5);
      const price = Number(m.price) || 0, offer = Number(m.offerPrice) || 0;
      const pct = price && offer && offer < price ? Math.round((1 - offer / price) * 100) : 0;
      const panel = m.model || price ? `<div class="sr-panel">
        <div class="sr-store">${esc2(tr(c.hotelName) || "")}</div>
        ${m.model ? `<div class="sr-model">${esc2(m.model)}</div>` : ""}
        ${m.size ? `<div class="sr-size">${esc2(m.size)}</div>` : ""}
        ${feats.length ? `<div class="sr-feats">${feats.map((f) => `<span>${esc2(f)}</span>`).join("")}</div>` : ""}
        ${price || offer ? `<div class="sr-prices">${pct ? `<div class="sr-old">${taka(price)}</div>` : ""}
          <div class="sr-price">${taka(offer && offer < price ? offer : price || offer)}</div>
          ${pct ? `<div class="sr-pct">${num(pct)}% ${t("srOff")}</div>` : ""}</div>` : ""}
        ${m.emi ? `<div class="sr-emi">${t("srEmi")}: ${esc2(m.emi)}</div>` : ""}
        ${m.offer ? `<div class="sr-offer">${esc2(m.offer)}</div>` : ""}
      </div>` : "";
      return panel + (sr.ticker ? `<div class="sr-ticker"><span>${esc2(sr.ticker)}</span></div>` : "") + `<div class="sr-hint">\u{1F3AE} ${t("srHint")}</div>`;
    }
    function srMenuHtml(open) {
      const canHome = !!(A && A.openTvHome && A.hasTvHome && A.hasTvHome());
      return `<div class="sr-menu ${open ? "" : "hidden"}" id="sr-menu">
      ${canHome ? `<button class="btn primary f" data-act="srexplore">\u{1F3E0} ${t("srExplore")}</button>` : ""}
      <button class="btn f" data-act="srlive">\u{1F4FA} ${t("liveTv")}</button>
      <button class="btn f" data-act="sryt">\u25B6\uFE0F YouTube</button>
      <button class="btn f" data-act="srclose">\u21A9 ${t("srBack")}</button></div>`;
    }
    let srMenuTimer = null;
    function showSrMenu() {
      const m = $("#sr-menu");
      if (!m) return;
      m.classList.remove("hidden");
      focused = null;
      ensureFocus('[data-act="srexplore"]');
      resetSrMenu();
    }
    function resetSrMenu() {
      clearTimeout(srMenuTimer);
      srMenuTimer = setTimeout(hideSrMenu, 25e3);
    }
    function hideSrMenu() {
      clearTimeout(srMenuTimer);
      const m = $("#sr-menu");
      if (m) m.classList.add("hidden");
      focused = null;
    }
    const srMenuOpen = () => !!($("#sr-menu") && !$("#sr-menu").classList.contains("hidden"));
    const SV = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
    const RICON = {
      livetv: SV('<rect x="2" y="5" width="20" height="13" rx="2"/><path d="M8 2l4 3 4-3M8 21h8"/>'),
      youtube: SV('<circle cx="12" cy="12" r="10"/><path d="M10 8.5l5.5 3.5-5.5 3.5z" fill="currentColor"/>'),
      netflix: SV('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7.5 3v18M16.5 3v18M3 12h18M3 7.5h4.5M3 16.5h4.5M16.5 7.5H21M16.5 16.5H21"/>'),
      prime: SV('<rect x="2" y="6.5" width="13.5" height="11" rx="2"/><path d="M15.5 10.5L22 7v10l-6.5-3.5"/>'),
      cast: SV('<path d="M4 8V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M2 12a9 9 0 0 1 9 9M2 16a5 5 0 0 1 5 5"/><circle cx="2.5" cy="20.5" r=".6" fill="currentColor"/>'),
      roomservice: SV('<path d="M4 18a8 8 0 0 1 16 0z"/><path d="M12 10V8M10 8h4M2.5 21h19"/>'),
      requests: SV('<path d="M15 3l-5.5 9.5M7 12.5h7l1.5 3.5-2 5H5.5l-1.5-5z"/><path d="M8 16.5v4.5M11.5 16.5v4.5"/>'),
      bill: SV('<path d="M6 2h12v20l-3-2-3 2-3-2-3 2z"/><path d="M9 7h6M9 11h6M9 15h3.5"/>'),
      services: SV('<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>'),
      nearby: SV('<path d="M12 22s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="10" r="2.6"/>'),
      lang: SV('<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20"/>'),
      settings: SV('<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>'),
      room: SV('<circle cx="7.5" cy="15.5" r="4.5"/><path d="M10.7 12.3L21 2M16 7l3 3M19 4l2 2"/>'),
      wifi: SV('<path d="M2 8.8a15 15 0 0 1 20 0M5 12.4a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r=".8" fill="currentColor"/>'),
      lock: SV('<rect x="4.5" y="11" width="15" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
      checkout: SV('<circle cx="12" cy="12" r="10"/><path d="M12 6.5V12l3.5 2"/>')
    };
    const RGROUPS = [
      { k: "rowWatch", ids: ["livetv", "youtube", "netflix", "prime", "cast"] },
      { k: "rowStay", ids: ["roomservice", "requests", "bill", "services", "nearby", "lang", "settings"] }
    ];
    function rangsHome(c, g, active, checkout) {
      const on = homeTiles().map((x) => x.id);
      const item = (x) => `<button class="r-item f" data-tile="${x.id}">
      <span class="r-ic">${RICON[x.id] || ""}</span><span class="r-lb">${esc2(x.label || t(x.k))}</span>
      ${x.id === "roomservice" && active ? `<span class="badge">${num(active)}</span>` : x.id === "requests" && openRq() ? `<span class="badge">${num(openRq())}</span>` : '<span class="r-go">\u203A</span>'}</button>`;
      const fact = (ic, k, v) => `<div class="r-fact"><span class="r-fic">${RICON[ic]}</span><div><div class="k">${k}</div><div class="v">${esc2(v)}</div></div></div>`;
      const wifi = c.wifi && c.wifi.ssid;
      if (g && g.checkoutAt) {
        checkout = dayMonth(new Date(g.checkoutAt).getTime(), true) + ", " + fmtTime(g.checkoutAt);
      }
      return `
      <div class="r-top">
        <div class="r-brand"><img class="r-logo" src="rangs-logo.png" alt="RANGS"><span class="r-sub">HOTEL MODE TV</span>
          ${c.logo ? `<img src="${esc2(abs(c.logo))}" alt="">` : ""}<span class="r-hotel">${esc2(tr(c.hotelName) || "Hotel")}</span></div>
        <div class="r-clock"><span class="wx" id="wx"></span><span class="time" id="clk-t"></span><span class="date" id="clk-d"></span></div>
      </div>
      <div class="r-body">
        <nav class="r-menu">
          ${RGROUPS.map((grp) => {
        const items = grp.ids.filter((id) => on.includes(id)).map((id) => TILES.filter((x) => x.id === id)[0]);
        return items.length ? `<div class="r-grp">${t(grp.k)}</div>${items.map(item).join("")}` : "";
      }).join("")}
        </nav>
        <section class="r-main">
          <div class="r-hero">
            <div class="hello">${esc2(t("welcome"))}</div>
            <h1>${esc2(g ? g.name : t("guestDefault"))}</h1>
            <p>${esc2(tr(c.welcome))}</p>
          </div>
          <div class="r-facts">
            ${fact("room", t("room"), num(cfg.room || "\u2014")).replace('class="r-fact"', 'class="r-fact r-room"')}
            ${wifi ? fact("wifi", t("wifi"), c.wifi.ssid) + fact("lock", t("password"), c.wifi.password || "\u2014") : ""}
            ${fact("checkout", t("checkout"), checkout).replace('class="r-fact"', 'class="r-fact r-co"')}
          </div>
          <div class="r-lower">
            ${qrCards()}
            ${promoList().length && promoCfg().home !== false ? '<div class="promo" id="promo"></div>' : `<div class="r-help">
              <div class="r-help-ic">${RICON.settings}</div>
              <div><div class="t">${t("rHelpT")}</div><p>${t("rHelp")}</p>
              ${c.receptionPhone && c.receptionPhone !== "0" ? `<div class="r-call">${t("rCall")}: <b>${esc2(num(c.receptionPhone))}</b></div>` : ""}</div></div>`}
          </div>
        </section>
      </div>
      ${cfg.standalone && cfg.adminUrl ? `<div class="adminlink">\u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AA\u09CD\u09AF\u09BE\u09A8\u09C7\u09B2 \xB7 Admin: <b>${esc2(cfg.adminUrl)}</b></div>` : ""}`;
    }
    function tickClock() {
      const tEl = $("#clk-t"), dEl = $("#clk-d");
      if (tEl) tEl.textContent = fmtTime(now());
      if (dEl) dEl.textContent = fmtDate(now());
      const pEl = $("#clk-p");
      if (pEl) pEl.textContent = dayPart(now());
      renderWeather();
    }
    const DEFAULT_WEATHER = { city: { bn: "\u09A2\u09BE\u0995\u09BE", en: "Dhaka" }, lat: 23.8103, lon: 90.4125 };
    let weather = store.get("weather", null);
    function weatherPlace() {
      const w = state && state.content && state.content.weather || DEFAULT_WEATHER;
      const lat = Number(w.lat), lon = Number(w.lon);
      return Number.isFinite(lat) && Number.isFinite(lon) && (lat || lon) ? __spreadProps(__spreadValues({}, w), { lat, lon }) : null;
    }
    function weatherIcon(code) {
      if (code === 0) return "\u2600\uFE0F";
      if (code <= 2) return "\u{1F324}\uFE0F";
      if (code === 3) return "\u2601\uFE0F";
      if (code === 45 || code === 48) return "\u{1F32B}\uFE0F";
      if (code >= 95) return "\u26C8\uFE0F";
      if (code >= 80) return "\u{1F326}\uFE0F";
      if (code >= 71 && code <= 77) return "\u2744\uFE0F";
      if (code >= 51) return "\u{1F327}\uFE0F";
      return "\u{1F321}\uFE0F";
    }
    function renderWeather() {
      const el = $("#wx");
      if (!el) return;
      const place = weatherPlace();
      const fresh = weather && place && Math.abs(weather.lat - place.lat) < 0.01 && Math.abs(weather.lon - place.lon) < 0.01 && Date.now() - weather.at < 3 * 3600 * 1e3;
      el.textContent = fresh ? `${weatherIcon(weather.code)} ${num(Math.round(weather.temp))}\xB0C` : "";
      el.title = place ? tr(place.city) : "";
    }
    function loadWeather() {
      return __async(this, null, function* () {
        const place = weatherPlace();
        if (!place) {
          renderWeather();
          return;
        }
        try {
          const u = `https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lon}&current=temperature_2m,weather_code&timezone=auto`;
          const r = yield fetch(u, { cache: "no-store" });
          if (!r.ok) throw new Error(r.status);
          const d = yield r.json();
          if (d.current && typeof d.current.temperature_2m === "number") {
            weather = { temp: d.current.temperature_2m, code: d.current.weather_code, at: Date.now(), lat: place.lat, lon: place.lon };
            store.set("weather", weather);
          }
        } catch (e) {
        }
        renderWeather();
      });
    }
    function openView(name, render) {
      viewName = name;
      viewRender = render;
      viewEl.classList.remove("hidden");
      if (focused) focused.classList.remove("focus");
      focused = null;
      render();
      ensureFocus();
    }
    function rerenderView(keepSel) {
      if (!viewRender) return;
      const sel = keepSel || (focused && focused.dataset.key ? `[data-key="${focused.dataset.key}"]` : null);
      viewRender();
      focused = null;
      ensureFocus(sel);
    }
    function closeView() {
      viewEl.classList.add("hidden");
      viewEl.innerHTML = "";
      viewName = null;
      viewRender = null;
      clearTimeout(pinIdle);
      focused = null;
      ensureFocus('[data-tile="livetv"]');
    }
    const head = (title) => `<div class="view-head"><h2>${esc2(title)}</h2><div class="hint">${esc2(t("back"))}</div></div>`;
    function launch(pkg) {
      if (A && A.launchApp(pkg)) return;
      toast(t("noApp"));
    }
    function openLiveTv() {
      const lt = state && state.content && state.content.liveTv || { mode: "tuner" };
      if (lt.mode === "iptv") {
        openView("livetv", () => {
          const ch = lt.channels || [];
          viewEl.innerHTML = head(t("liveTv")) + `<div class="view-body"><div class="scroll"><div class="cards">
          ${ch.length ? ch.map((c, i) => `<button class="card f in-card" data-key="ch${i}" data-act="play" data-i="${i}">
            ${inputIc("iptv", "\u{1F4E1}")}<span><div class="t">${num(i + 1)}. ${esc2(c.name)}</div></span></button>`).join("") : `<div class="empty">${t("noChannels")}</div>`}</div></div></div>`;
        });
        return;
      }
      if (lt.mode === "direct") {
        if (A && A.openLiveTv(lt.package || "")) return;
        toast(t("noApp"));
        return;
      }
      openInputs(lt);
    }
    const INPUT_ICON = { hdmi: "\u{1F50C}", tuner: "\u{1F4E1}", av: "\u{1F39B}", component: "\u{1F39B}", pc: "\u{1F5A5}", other: "\u{1F4FA}" };
    const jacks = (a, b, c) => [[4.4, a], [12, b], [19.6, c]].map(([x, col]) => `<circle cx="${x}" cy="12" r="3.9" fill="${col}" stroke="none"/><circle cx="${x}" cy="12" r="1.5" fill="#1b2130" stroke="none"/>`).join("");
    const INPUT_SVG = {
      hdmi: SV('<path d="M2.5 8.5h19v4.2l-2.3 2.8H4.8l-2.3-2.8z"/><path d="M6.5 11.8h11"/><path d="M8 15.5v3M16 15.5v3"/>'),
      tuner: SV('<circle cx="12" cy="9.5" r="1.8"/><path d="M12 11.3V21M8.5 21h7M8.2 13.3a5.4 5.4 0 0 1 0-7.6M15.8 5.7a5.4 5.4 0 0 1 0 7.6M5.4 16.1a9.4 9.4 0 0 1 0-13.2M18.6 2.9a9.4 9.4 0 0 1 0 13.2"/>'),
      av: SV(jacks("#ffd23f", "#ffffff", "#ff5a52")),
      component: SV(jacks("#4cd07d", "#4a9bff", "#ff5a52")),
      pc: SV('<rect x="2.5" y="3.5" width="19" height="12.5" rx="2"/><path d="M8 20.5h8M12 16v4.5"/>'),
      other: RICON.livetv,
      menu: SV('<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>'),
      iptv: SV('<rect x="2" y="5" width="20" height="13" rx="2"/><path d="M10 9l5 2.5-5 2.5z" fill="currentColor"/><path d="M8 21h8"/>')
    };
    const inputIc = (type, emoji) => BRAND === "rangs" ? `<span class="ic in-ic in-${type}">${INPUT_SVG[type] || INPUT_SVG.other}</span>` : `<span class="ic">${emoji}</span>`;
    function tvInputs() {
      if (!A || !A.getTvInputs) return [];
      try {
        return JSON.parse(A.getTvInputs()) || [];
      } catch (e) {
        return [];
      }
    }
    function openInputs(lt) {
      openView("inputs", () => {
        const list = tvInputs();
        const hasTuner = list.some((i) => i.type === "tuner");
        const cards = [];
        if (!hasTuner) cards.push(`<button class="card f in-card" data-key="in-tuner" data-act="tuner">
        ${inputIc("tuner", "\u{1F4E1}")}<span><div class="t">${t("tvChannels")}</div><div class="s">TV / ATV / DTV</div></span></button>`);
        list.forEach((inp, i) => cards.push(`<button class="card f in-card" data-key="in${i}" data-act="input" data-id="${esc2(inp.id)}">
        ${inputIc(INPUT_ICON[inp.type] ? inp.type : "other", INPUT_ICON[inp.type] || "\u{1F4FA}")}<span><div class="t">${esc2(inp.label)}</div>
        <div class="s">${inp.type === "hdmi" ? "HDMI" : inp.type === "tuner" ? "TV" : esc2(inp.type.toUpperCase())}${inp.type === "hdmi" && inp.state === 0 ? ` \xB7 <span class="in-on">\u25CF ${t("inputOn")}</span>` : ""}</div></span></button>`));
        cards.push(`<button class="card f in-card" data-key="in-menu" data-act="inputmenu">
        ${inputIc("menu", "\u2630")}<span><div class="t">${t(list.length ? "sourceMenu" : "moreInputs")}</div><div class="s">${t("sourceMenu")}</div></span></button>`);
        viewEl.innerHTML = head(t("chooseInput")) + `<div class="view-body"><div class="scroll">
        <div class="empty" style="padding-top:0">${t(list.length ? "inputHint" : A && !A.getTvInputs ? "oldApp" : "noInputs")}</div>
        <div class="cards">${cards.join("")}</div></div></div>`;
      });
    }
    function playChannel(i) {
      const ch = state.content.liveTv.channels[i];
      const v = $("#player");
      v.src = ch.url;
      v.classList.remove("hidden");
      v.play().catch(() => toast(t("noApp")));
      playing = true;
    }
    let playing = false;
    function stopPlayer() {
      const v = $("#player");
      v.pause();
      v.removeAttribute("src");
      v.load();
      v.classList.add("hidden");
      playing = false;
    }
    function openServices() {
      openView("services", () => {
        const c = state && state.content || {};
        viewEl.innerHTML = head(t("services")) + `<div class="view-body"><div class="scroll"><div class="cards">
        ${(c.services || []).map((s, i) => `<div class="card f" data-key="s${i}" tabindex="-1">
          <span class="ic">${esc2(s.icon || "\u2022")}</span>
          <span><div class="t">${esc2(tr(s.name))}</div><div class="s">${esc2(tr(s.note))}</div></span>
          <span class="big">${esc2(num(s.hours || ""))}</span></div>`).join("")}
        <div class="card f" data-key="rec" tabindex="-1"><span class="ic">\u260E</span><span><div class="t">${t("reception")}</div></span>
          <span class="big">${esc2(num(c.receptionPhone || ""))}</span></div>
      </div></div></div>`;
      });
    }
    const RQIC = {
      clean: SV('<path d="M15 3l-5.5 9.5M7 12.5h7l1.5 3.5-2 5H5.5l-1.5-5z"/><path d="M8 16.5v4.5M11.5 16.5v4.5"/>'),
      towel: SV('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M5 8h14M9 13h6M9 16.5h6"/>'),
      soap: SV('<rect x="6" y="9" width="12" height="12" rx="3"/><path d="M10 9V6h4v3M12 6V3.5M14 3.5h-4"/>'),
      water: SV('<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/>'),
      repair: SV('<path d="M14.7 6.3a4 4 0 0 0-5.3 5.3L3.5 17.5a2.1 2.1 0 0 0 3 3l5.9-5.9a4 4 0 0 0 5.3-5.3l-2.6 2.6-2.4-.6-.6-2.4z"/>'),
      alarm: SV('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M4 4l3 2.5M20 4l-3 2.5"/>'),
      bag: SV('<rect x="4" y="7" width="16" height="13" rx="2"/><path d="M9 7V4.5h6V7M9 11v5M15 11v5"/>'),
      dnd: SV('<circle cx="12" cy="12" r="9"/><path d="M7 12h10"/>'),
      bell: SV('<path d="M4 18a8 8 0 0 1 16 0z"/><path d="M12 10V8M10 8h4M2.5 21h19"/>')
    };
    const rqState = () => state && state.service || { on: false, items: [], requests: [] };
    const openRq = () => (rqState().requests || []).filter((q) => q.status === "new" || q.status === "taken").length;
    const WAKE_TIMES = ["05:00", "05:30", "06:00", "06:30", "07:00", "07:30", "08:00", "08:30", "09:00", "09:30", "10:00"];
    const clock12 = (hhmm2) => {
      const [h, m] = hhmm2.split(":").map(Number);
      return num((h + 11) % 12 + 1) + ":" + num(String(m).padStart(2, "0")) + (lang === "bn" ? h < 12 ? " am" : " pm" : h < 12 ? " am" : " pm");
    };
    let rqPick = null;
    let rqBusy = false;
    function openRequests() {
      rqPick = null;
      openView("requests", () => {
        const sv = rqState();
        const pick = rqPick;
        const f = pick ? "" : " f";
        const tile = (it) => `<button class="rq${f}${it.dnd && sv.dnd ? " on" : ""}" data-act="rq" data-id="${esc2(it.id)}" data-key="rq-${esc2(it.id)}">
          <span class="rq-ic">${RQIC[it.icon] || RQIC.bell}</span><span class="rq-lb">${esc2(tr(it.label))}</span>
          ${it.dnd ? `<span class="rq-s">${sv.dnd ? t("dndOn") : ""}</span>` : it.options && it.options.length && it.id === "repair" ? `<span class="rq-s">${esc2(it.options.slice(0, 4).map(tr).join(" \xB7 "))}</span>` : ""}</button>`;
        const reqLine = (q) => {
          const by = q.status === "taken" && q.by ? " \xB7 " + t("rqBy", { n: q.by }) : "";
          const what = (q.detail && q.type !== "wakeup" ? tr(q.detail) + (q.qty > 1 ? " \xD7 " + num(q.qty) : "") : tr(q.label) + (q.qty > 1 ? " \xD7 " + num(q.qty) : "")) + (q.type === "wakeup" && q.detail ? " \xB7 " + clock12(tr(q.detail)) : "");
          return `<div class="rq-line${q.status === "new" && !pick ? " f" : ""}" ${q.status === "new" ? `data-act="rqx" data-id="${q.id}" data-key="rqx-${q.id}"` : ""} tabindex="-1">
          <span class="rq-lic">${RQIC[q.icon] || RQIC.bell}</span>
          <div><b>${esc2(what)}</b><div class="s"><span class="status st-${q.status === "taken" ? "preparing" : q.status === "done" ? "delivered" : q.status}">${t("rq_" + q.status)}</span>
          ${esc2(by)} \xB7 ${esc2(fmtTime(q.status === "done" && q.doneAt ? q.doneAt : q.at))}</div></div></div>`;
        };
        let ask = "";
        if (pick) {
          const it = pick.item;
          const btn = (val, label, key) => `<button class="btn f" data-act="rqp" data-v="${esc2(val)}" data-key="rqp-${esc2(key)}">${esc2(label)}</button>`;
          const body = pick.step === "opt" ? it.options.map((o, i) => btn(o.bn, tr(o), "o" + i)).join("") : pick.step === "qty" ? Array.from({ length: it.qty }, (_, i) => btn(String(i + 1), num(i + 1), "q" + i)).join("") : pick.step === "time" ? WAKE_TIMES.map((tm) => btn(tm, clock12(tm), tm)).join("") : btn("yes", t("rqYesCancel"), "yes") + btn("no", t("rqNo"), "no");
          ask = `<div class="rq-ask"><div class="rq-ask-in"><div class="rq-ask-ic">${RQIC[pick.step === "cancel" ? "bell" : it.icon] || RQIC.bell}</div>
          <h3>${esc2(pick.step === "cancel" ? t("rqCancelQ") : tr(it.label))}</h3>
          <p>${esc2(pick.step === "opt" ? t("whichOne") : pick.step === "qty" ? (pick.detail ? pick.detailLabel + " \u2014 " : "") + t("howMany") : pick.step === "time" ? t("wakeTime") : "")}</p>
          <div class="rq-ans">${body}</div></div></div>`;
        }
        viewEl.innerHTML = head(t("rqTitle")) + `<div class="view-body rq-body">
        <div class="scroll"><p class="rq-sub">${esc2(t("rqSub"))} \xB7 ${esc2(t("room"))} ${esc2(num(cfg.room || ""))}</p>
          <div class="rq-grid">${(sv.items || []).map(tile).join("")}</div>
          <p class="rq-hint">${esc2(t("rqHint"))}</p></div>
        <div class="side"><div class="box scroll" style="flex:1"><h3>${t("myRequests")}</h3>
          ${(sv.requests || []).length ? sv.requests.map(reqLine).join("") : `<div class="empty">${t("noRequests")}</div>`}</div></div>
      </div>${ask}`;
      });
    }
    function rqPost(path, body) {
      return __async(this, null, function* () {
        const r = yield fetch(apiBase() + "/api/tv/" + path, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(Object.assign({ hotel: cfg.hotelCode || "", device: cfg.deviceId, room: cfg.room }, body))
        });
        const j = yield r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || t("rqFail"));
        return j;
      });
    }
    function rqRefresh() {
      fetch(apiBase() + "/api/tv/state?" + qs({ room: cfg.room, hotel: cfg.hotelCode || "", device: cfg.deviceId }), { cache: "no-store" }).then((r) => r.ok ? r.json() : null).then((s) => {
        if (s) applyState(s);
      }).catch(() => {
      });
    }
    function rqSend(it, detail, qty) {
      return __async(this, null, function* () {
        if (rqBusy) return;
        rqBusy = true;
        rqPick = null;
        rerenderView(`[data-key="rq-${it.id}"]`);
        try {
          yield rqPost("service", { type: it.id, detail: detail || "", qty: qty || 1, clientId: cfg.deviceId + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) });
          toast(t("rqSent"), 5e3);
          rqRefresh();
        } catch (e) {
          toast("\u26A0 " + (e.message || t("rqFail")), 6e3);
        } finally {
          rqBusy = false;
        }
      });
    }
    function rqActivate(el) {
      const sv = rqState();
      const act = el.dataset.act;
      if (act === "rq") {
        const it = (sv.items || []).filter((x) => x.id === el.dataset.id)[0];
        if (!it) return;
        if (it.dnd) {
          rqPost("dnd", { on: !sv.dnd }).then(() => {
            toast(sv.dnd ? t("dndUnset") : t("dndSet"));
            rqRefresh();
          }).catch((e) => toast("\u26A0 " + e.message, 6e3));
          return;
        }
        if (it.wakeup) rqPick = { item: it, step: "time" };
        else if (it.options && it.options.length) rqPick = { item: it, step: "opt" };
        else if (it.qty) rqPick = { item: it, step: "qty" };
        else return rqSend(it);
        rerenderView(".rq-ans .f");
      } else if (act === "rqp") {
        const pick = rqPick;
        if (!pick) return;
        const v = el.dataset.v;
        if (pick.step === "cancel") {
          rqPick = null;
          if (v === "yes") rqPost("service/cancel", { id: pick.id }).then(() => {
            toast(t("rqCancelled"));
            rqRefresh();
          }).catch((e) => toast("\u26A0 " + e.message, 6e3));
          rerenderView();
        } else if (pick.step === "opt") {
          const o = pick.item.options.filter((x) => x.bn === v)[0];
          if (pick.item.qty) {
            rqPick = { item: pick.item, step: "qty", detail: v, detailLabel: o ? tr(o) : v };
            rerenderView(".rq-ans .f");
          } else rqSend(pick.item, v, 1);
        } else if (pick.step === "qty") rqSend(pick.item, pick.detail, Number(v));
        else if (pick.step === "time") rqSend(pick.item, v, 1);
      } else if (act === "rqx") {
        rqPick = { item: { icon: "bell", label: "" }, step: "cancel", id: Number(el.dataset.id) };
        rerenderView('[data-key="rqp-no"]');
      }
    }
    function openNearby() {
      openView("nearby", () => {
        const c = state && state.content || {};
        viewEl.innerHTML = head(t("nearby")) + `<div class="view-body"><div class="scroll"><div class="cards">
        ${(c.nearby || []).map((s, i) => `<div class="card f" data-key="n${i}" tabindex="-1">
          <span class="ic">${esc2(s.icon || "\u{1F4CD}")}</span>
          <span><div class="t">${esc2(tr(s.name))}</div><div class="s">${esc2(tr(s.note))}</div></span>
          <span class="big">${esc2(num(s.distance || ""))}</span></div>`).join("")}
      </div></div></div>`;
      });
    }
    function openBill() {
      openView("bill", () => {
        const b = state && state.bill;
        const qr = state && state.menuUrl && ((state.content || {}).qr || {}).menu !== false ? qrSvg(abs(state.menuUrl)) : "";
        viewEl.innerHTML = head(t("myBill")) + `<div class="view-body"><div class="scroll"><div class="box bill">
        ${b && b.lines.length ? b.lines.map((l, i) => {
          const prev = b.lines[i - 1];
          const head2 = l.kind === "order" && (!prev || prev.orderId !== l.orderId) ? `<div class="bill-grp">${t(String(l.billNo || "").startsWith("#") ? "orderL" : "billNoL")} <b>${esc2(l.billNo || "")}</b> \xB7 ${esc2(dayMonth(l.at, true))}, ${fmtTime(l.at)}</div>` : "";
          return head2 + `<div class="line f${l.kind === "order" ? " it" : ""}" data-key="b${i}" tabindex="-1"><b>${esc2(num(billDesc(l)))}</b>
          <span>${num(l.qty)} \xD7 ${taka(l.price)} = <b>${taka(l.amount)}</b></span></div>`;
        }).join("") : `<div class="empty">${t(state && state.guest ? "emptyBill" : "noBill")}</div>`}
        <div class="total"><span>${t("total2")}</span><span>${taka(b ? b.total : 0)}</span></div>
        ${b && b.paid ? `<div class="line"><span>${t("paidL")}</span><b>\u2212 ${taka(b.paid)}</b></div><div class="total"><span>${t("dueL")}</span><span>${taka(b.due)}</span></div>` : ""}</div>
        <div class="empty">${t("billNote")}</div></div>
        ${qr ? `<div class="side"><div class="box qrbox">${qr}<div>${t("billOnPhone")}</div></div></div>` : ""}</div>`;
      });
    }
    function openCast() {
      openView("cast", () => {
        const info = A && A.getCastInfo ? safeJson(A.getCastInfo()) : {};
        const w = (state && state.content || {}).wifi || {};
        const apps = info.apps || [];
        const steps = info.googleCast === false && apps.length ? t("mirrorSteps") : t("castSteps");
        viewEl.innerHTML = head(t("castTitle")) + `<div class="view-body"><div class="scroll">
        ${info.name ? `<div class="box"><div class="s" style="color:var(--muted)">${t("castName")}</div><div class="castname">${esc2(info.name)}</div></div>` : ""}
        <ol class="steps">${steps.map((x) => `<li>${esc2(x)}</li>`).join("")}</ol>
        ${apps.length ? `<div class="cat">${t("castApps")}</div><div class="cards">${apps.map((p, i) => `<button class="card f" data-key="ca${i}" data-act="castapp" data-pkg="${esc2(p.pkg)}">
          <span class="ic">\u{1F4F2}</span><span><div class="t">${esc2(p.label)}</div></span></button>`).join("")}</div>` : ""}
        <div class="empty">${t("castPrivacy")}</div></div>
        ${w.ssid ? `<div class="side"><div class="box qrbox">${qrSvg(wifiText(w))}<div>${t("scanWifi")}</div><div style="color:var(--gold);margin-top:.6vh">${esc2(w.ssid)}</div></div></div>` : ""}</div>`;
      });
    }
    const menuById = (id) => (state && state.menu || []).find((m) => m.id === Number(id));
    function cartLines() {
      return Object.entries(cart).filter(([, q]) => q > 0).map(([id, q]) => ({ item: menuById(id), qty: q })).filter((l) => l.item);
    }
    function allOrders() {
      const pend = outbox.filter((o) => o.room === cfg.room).map((o) => ({
        id: o.clientId,
        status: "pending",
        items: o.items.map((i) => {
          const m = menuById(i.id) || {};
          return __spreadProps(__spreadValues({}, i), { name_bn: m.name_bn, name_en: m.name_en, price: m.price || 0 });
        }),
        total: o.items.reduce((s, i) => s + ((menuById(i.id) || {}).price || 0) * i.qty, 0),
        created_at: o.createdAt
      }));
      return pend.concat(state && state.orders || []);
    }
    function openRoomService() {
      openView("roomservice", () => {
        const menu = state && state.menu || [];
        const cats = [];
        for (const m of menu) {
          if (!cats.includes(m.category)) cats.push(m.category);
        }
        const lines = cartLines();
        const total = lines.reduce((s, l) => s + l.item.price * l.qty, 0);
        const orders = allOrders();
        const off = !!(state && state.license && state.license.ordersOff);
        const phoneQr = state && state.menuUrl && ((state.content || {}).qr || {}).menu !== false ? qrSvg(abs(state.menuUrl)) : "";
        viewEl.innerHTML = head(t("roomService")) + `<div class="view-body">
        <div class="scroll">
          ${cats.map((cat) => `<div class="cat">${esc2(cat)}</div>` + menu.filter((m) => m.category === cat).map((m) => `
            <div class="item ${m.available ? "" : "na"}">
              ${m.image ? `<img src="${esc2(abs(m.image))}" alt="">` : ""}
              <div class="nm"><div class="t">${esc2(lang === "en" && m.name_en ? m.name_en : m.name_bn)}</div>
                <div class="s">${esc2(m.available ? (lang === "en" ? m.description_en : m.description_bn) || "" : t("unavailable"))}</div></div>
              <div class="price">${taka(m.price)}</div>
              <div class="qty">
                <button class="btn sq f" data-key="m${m.id}-" data-act="dec" data-id="${m.id}" ${m.available && cart[m.id] ? "" : "disabled"}>\u2212</button>
                <span class="n">${num(cart[m.id] || 0)}</span>
                <button class="btn sq f" data-key="m${m.id}+" data-act="inc" data-id="${m.id}" ${m.available ? "" : "disabled"}>+</button>
              </div>
            </div>`).join("")).join("")}
        </div>
        <div class="side">
          <div class="box"><h3>${t("cart")}</h3>
            ${lines.length ? lines.map((l) => `<div class="line"><b>${num(l.qty)} \xD7 ${esc2(lang === "en" && l.item.name_en ? l.item.name_en : l.item.name_bn)}</b><span>${taka(l.item.price * l.qty)}</span></div>`).join("") : `<div class="empty">${t("emptyCart")}</div>`}
            <div class="total"><span>${t("total")}</span><span>${taka(total)}</span></div>
            ${off ? `<div class="empty" style="color:var(--warn)">${t("ordersOff")}</div>` : ""}
            <div style="margin-top:2vh"><button class="btn primary f" data-key="send" data-act="send" ${lines.length && state && state.guest && !off ? "" : "disabled"}>${t("send")}</button></div>
          </div>
          ${phoneQr && !off ? `<div class="box qrrow">${phoneQr}<div>${t("orderOnPhone")}</div></div>` : ""}
          <div class="box scroll" style="flex:1"><h3>${t("myOrders")}</h3>
            ${orders.length ? orders.slice(0, 8).map((o) => `<div class="line"><b>${o.items.map((i) => num(i.qty) + "\xD7 " + esc2(lang === "en" && i.name_en ? i.name_en : i.name_bn)).join(", ")}</b>
              <span class="status st-${o.status}">${t("st_" + o.status)}</span></div>`).join("") : `<div class="empty">${t("noOrders")}</div>`}
          </div>
        </div></div>`;
      });
    }
    function placeOrder() {
      const lines = cartLines();
      if (!lines.length || !state || !state.guest) return;
      const order = {
        clientId: cfg.deviceId + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        hotel: cfg.hotelCode || "",
        room: cfg.room,
        items: lines.map((l) => ({ id: l.item.id, qty: l.qty })),
        createdAt: Date.now()
      };
      outbox.push(order);
      store.set("outbox", outbox);
      cart = {};
      rerenderView('[data-key="send"]');
      flushOutbox().then((sentAll) => toast(sentAll ? t("sent") : t("queued")));
    }
    let flushing = false;
    function flushOutbox() {
      return __async(this, null, function* () {
        if (flushing || !apiBase()) return outbox.length === 0;
        flushing = true;
        try {
          while (outbox.length) {
            const o = outbox[0];
            let res;
            try {
              res = yield fetch(apiBase() + "/api/tv/orders", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(o)
              });
            } catch (e) {
              return false;
            }
            if (!res.ok && res.status >= 500) return false;
            if (!res.ok) {
              const body = yield res.json().catch(() => ({}));
              toast(body.error || "Error");
            }
            outbox.shift();
            store.set("outbox", outbox);
          }
          return true;
        } finally {
          flushing = false;
          if (viewName === "roomservice") rerenderView();
          else if (!viewName) renderHome();
        }
      });
    }
    const LOCK_MS = 5 * 60 * 1e3;
    let pinEntry = "";
    let pinIdle = null;
    function resetPinIdle() {
      clearTimeout(pinIdle);
      pinIdle = setTimeout(() => {
        if (viewName === "pin") closeView();
      }, 3e4);
    }
    function openPin() {
      if (!cfg.room || !state || !state.tv || cfg.serverLocked && !cfg.hotelCode) return openTvAdmin();
      pinEntry = "";
      openView("pin", renderPin);
      resetPinIdle();
    }
    function renderPin(msg, err) {
      const lock = store.get("pinLock", { fails: 0, until: 0 });
      const locked = lock.until > Date.now();
      viewEl.innerHTML = `<div class="pin">
      <h2>${t("pinTitle")}</h2>
      <div class="s ${err || locked ? "err" : ""}">${esc2(locked ? t("pinLocked", { m: num(Math.ceil((lock.until - Date.now()) / 6e4)) }) : msg || t("pinHint"))}</div>
      <div class="dots">${[0, 1, 2, 3].map((i) => `<span class="${i < pinEntry.length ? "on" : ""}"></span>`).join("")}</div>
      <div class="pad">${["1", "2", "3", "4", "5", "6", "7", "8", "9", "\u232B", "0", "OK"].map((k) => `<button class="btn f" data-key="p${k}" data-act="pin" data-k="${k}" ${locked ? "disabled" : ""}>${k}</button>`).join("")}</div>
    </div>`;
    }
    function pinKey(k) {
      resetPinIdle();
      const lock = store.get("pinLock", { fails: 0, until: 0 });
      if (lock.until > Date.now()) return;
      if (k === "\u232B") pinEntry = pinEntry.slice(0, -1);
      else if (k === "OK") {
      } else if (pinEntry.length < 4) pinEntry += k;
      if (pinEntry.length === 4 || k === "OK" && pinEntry.length) {
        const ok = sha256(state.tv.pinSalt + pinEntry) === state.tv.pinHash;
        pinEntry = "";
        if (ok) {
          store.set("pinLock", { fails: 0, until: 0 });
          return openTvAdmin();
        }
        lock.fails++;
        if (lock.fails >= 5) {
          lock.until = Date.now() + LOCK_MS;
          lock.fails = 0;
          reportAlert("pin_lockout");
        }
        store.set("pinLock", lock);
        viewRender = () => renderPin(t("pinWrong", { n: num(5 - lock.fails) }), true);
        return rerenderView();
      }
      viewRender = () => renderPin();
      rerenderView();
    }
    function reportAlert(kind, message) {
      if (!apiBase()) return;
      fetch(apiBase() + "/api/tv/alert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hotel: cfg.hotelCode || "", room: cfg.room, kind, message })
      }).catch(() => {
      });
    }
    function openTvAdmin() {
      clearTimeout(pinIdle);
      openView("tvadmin", renderTvAdmin);
    }
    function renderTvAdmin(msg) {
      const info = A ? safeJson(A.getAppInfo()) : {};
      const lastSync = store.get("lastSync", 0);
      viewEl.innerHTML = `${head("\u099F\u09BF\u09AD\u09BF-\u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \xB7 TV admin")}
      <div class="form">
        <div class="field"><label>\u099F\u09BF\u09AD\u09BF \u099F\u09CB\u0995\u09C7\u09A8 \xB7 TV token <span style="color:var(--gold)">(\u09EC \u0985\u0999\u09CD\u0995 \u2014 \u09B8\u09C1\u09AA\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09A6\u09C7\u09AC\u09C7\u09A8)</span></label><input class="f" data-key="hcode" id="in-hotel" value="${esc2(cfg.hotelCode || "")}" placeholder="\u09AF\u09C7\u09AE\u09A8 482913" inputmode="numeric" style="text-transform:uppercase"></div>
        <div class="field"><label>\u09B0\u09C1\u09AE / \u09B8\u09CD\u0995\u09CD\u09B0\u09BF\u09A8 \u09A8\u09AE\u09CD\u09AC\u09B0 \xB7 Room / screen</label><input class="f" data-key="room" id="in-room" value="${esc2(cfg.room || "")}" inputmode="numeric"></div>
        ${cfg.serverLocked ? "" : `<div class="field"><label>\u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0\u09C7\u09B0 \u09A0\u09BF\u0995\u09BE\u09A8\u09BE \xB7 Server <span style="color:var(--gold)">(\u0996\u09BE\u09B2\u09BF = \u098F\u0987 \u099F\u09BF\u09AD\u09BF\u09A4\u09C7\u0987 \u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0)</span></label><input class="f" data-key="srv" id="in-srv" value="${esc2(cfg.standalone ? "" : cfg.serverUrl || "")}" placeholder="\u0996\u09BE\u09B2\u09BF \u09B0\u09BE\u0996\u09C1\u09A8 \xB7 or http://192.168.1.10:8080"></div>`}
      </div>
      ${cfg.serverLocked ? `<div style="color:var(--muted);margin-top:1.5vh">\u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0: ${esc2(cfg.serverUrl)} (\u0985\u09CD\u09AF\u09BE\u09AA\u09C7 \u09AC\u09B8\u09BE\u09A8\u09CB) \u2014 \u09B6\u09C1\u09A7\u09C1 \u09B9\u09CB\u099F\u09C7\u09B2 \u0995\u09CB\u09A1 \u0986\u09B0 \u09B0\u09C1\u09AE \u09A8\u09AE\u09CD\u09AC\u09B0 \u09A6\u09BF\u09A8, \u09A4\u09BE\u09B0\u09AA\u09B0 \u201C\u09B8\u09C7\u09AD \u0993 \u09B8\u0982\u09AF\u09CB\u0997 \u09AA\u09B0\u09C0\u0995\u09CD\u09B7\u09BE\u201D\u0964</div>` : ""}
      ${cfg.standalone ? `<div class="box" style="margin-top:2.5vh;max-width:70vw"><div style="color:var(--muted)">\u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AA\u09CD\u09AF\u09BE\u09A8\u09C7\u09B2 \u2014 \u098F\u0995\u0987 Wi-Fi-\u09A4\u09C7 \u09AB\u09CB\u09A8\u09C7\u09B0 \u09AC\u09CD\u09B0\u09BE\u0989\u099C\u09BE\u09B0\u09C7 \u0996\u09C1\u09B2\u09C1\u09A8 \xB7 Admin panel (same Wi-Fi):</div>
        <div style="font-size:2rem;font-weight:700;color:var(--gold);margin-top:1vh">${esc2(cfg.adminUrl || "")}</div>
        <div style="color:var(--muted);margin-top:0.6vh">\u09B2\u0997\u0987\u09A8: admin / admin123 (\u09AA\u09CD\u09B0\u09A5\u09AE\u09AC\u09BE\u09B0) \u2014 \u09AA\u09B0\u09C7 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09AC\u09A6\u09B2\u09BE\u09A8</div></div>` : ""}
      <div class="actions">
        <button class="btn primary f" data-key="save" data-act="save">\u09B8\u09C7\u09AD \u0993 \u09B8\u0982\u09AF\u09CB\u0997 \u09AA\u09B0\u09C0\u0995\u09CD\u09B7\u09BE</button>
        <button class="btn f" data-key="net" data-act="net">Wi-Fi / LAN</button>
        <button class="btn f" data-key="set" data-act="settings">\u099F\u09BF\u09AD\u09BF\u09B0 \u09B8\u09C7\u099F\u09BF\u0982\u09B8</button>
        <button class="btn f" data-key="reload" data-act="reload">\u09AA\u09C7\u099C \u09B0\u09BF\u09B2\u09CB\u09A1</button>
        <button class="btn danger f" data-key="exit" data-act="exit">\u0985\u09CD\u09AF\u09BE\u09AA \u09A5\u09C7\u0995\u09C7 \u09AC\u09C7\u09B0 \u09B9\u09A8</button>
        ${info.homeEnabled === false ? '<button class="btn f" data-key="enable" data-act="enable">\u09B2\u099E\u09CD\u099A\u09BE\u09B0 \u0986\u09AC\u09BE\u09B0 \u099A\u09BE\u09B2\u09C1</button>' : ""}
      </div>
      ${setupBox()}
      <div class="info">${msg ? `<div style="color:var(--gold)">${esc2(msg)}</div>` : ""}
        \u09AD\u09BE\u09B0\u09CD\u09B8\u09A8: ${esc2(cfg.versionName)} (${esc2(cfg.versionCode)}) \xB7 \u0986\u0987\u09AA\u09BF: ${esc2(info.ip || cfg.ip || "\u2014")} \xB7 \u09A1\u09BF\u09AD\u09BE\u0987\u09B8: ${esc2(cfg.deviceId)}<br>
        \u09B6\u09C7\u09B7 \u09B8\u09BF\u0999\u09CD\u0995: ${lastSync ? esc2(new Date(lastSync).toLocaleString("en-GB")) : "\u2014"} \xB7 \u09B8\u0982\u09AF\u09CB\u0997: ${wsOk ? "WebSocket" : lastPollOk ? "polling" : "\u09A8\u09C7\u0987"}
        \xB7 Device Owner: ${info.isDeviceOwner ? "\u09B9\u09CD\u09AF\u09BE\u0981" : "\u09A8\u09BE"} \xB7 ${esc2(info.model || "")} \xB7 Android ${esc2(info.sdk || "")}
      </div>`;
    }
    function setupStatus() {
      if (!A || !A.getSetupStatus) return null;
      return safeJson(A.getSetupStatus());
    }
    function setupBox() {
      const st = setupStatus();
      if (!st) return "";
      const row = (ok, label, act, btn) => `<div class="line" style="align-items:center"><b>${ok ? "\u2714" : "\u2716"} ${label}</b>
      ${ok ? '<span style="color:var(--ok)">\u099A\u09BE\u09B2\u09C1</span>' : `<button class="btn primary f" data-key="${act}" data-act="${act}">${btn}</button>`}</div>`;
      const homeOk = st.isDefaultHome || st.homeGuard;
      const all = homeOk && st.canAutoStart;
      return `<div class="box" style="margin-top:2.5vh;max-width:86vw">
      <h3>${all ? "\u2714 \u09B9\u09CB\u099F\u09C7\u09B2 \u09B8\u09CD\u0995\u09CD\u09B0\u09BF\u09A8\u0987 \u099F\u09BF\u09AD\u09BF\u09B0 \u09AE\u09C2\u09B2 \u09B8\u09CD\u0995\u09CD\u09B0\u09BF\u09A8" : "\u099F\u09BF\u09AD\u09BF\u09B0 \u09AE\u09C2\u09B2 \u09B8\u09CD\u0995\u09CD\u09B0\u09BF\u09A8 \u09AC\u09BE\u09A8\u09BE\u09A4\u09C7 \u09AC\u09BE\u0995\u09BF \u0986\u099B\u09C7"}</h3>
      ${row(st.homeGuard, "Home \u09AC\u09CB\u09A4\u09BE\u09AE \u2192 \u09B9\u09CB\u099F\u09C7\u09B2 \u09B8\u09CD\u0995\u09CD\u09B0\u09BF\u09A8 (Accessibility \u2192 ${esc(APP_NAME)} \u099A\u09BE\u09B2\u09C1 \u0995\u09B0\u09C1\u09A8)", "setguard", "Accessibility \u0996\u09C1\u09B2\u09C1\u09A8")}
      ${row(st.canAutoStart, "\u099F\u09BF\u09AD\u09BF \u099A\u09BE\u09B2\u09C1 \u09B9\u09B2\u09C7 \u09A8\u09BF\u099C\u09C7 \u0996\u09C1\u09B2\u09AC\u09C7", "setauto", "\u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09A6\u09BF\u09A8")}
      ${st.homeGuard ? "" : row(st.isDefaultHome, "Home \u0985\u09CD\u09AF\u09BE\u09AA (\u0995\u09BF\u099B\u09C1 \u099F\u09BF\u09AD\u09BF\u09A4\u09C7 \u098F\u099F\u09BE \u0995\u09BE\u099C \u0995\u09B0\u09C7 \u09A8\u09BE, \u09A4\u0996\u09A8 \u0989\u09AA\u09B0\u09C7\u09B0\u099F\u09BE \u099A\u09BE\u09B2\u09C1 \u0995\u09B0\u09C1\u09A8)", "sethome", "Home \u0985\u09CD\u09AF\u09BE\u09AA \u09AC\u09BE\u09A8\u09BE\u09A8")}
      ${all ? "" : `<div style="color:var(--muted);margin-top:1vh;line-height:1.6">Accessibility-\u09A4\u09C7 ${esc2(APP_NAME)} \u09A7\u09C2\u09B8\u09B0 (\u09AC\u09A8\u09CD\u09A7 \u0995\u09B0\u09BE) \u09A6\u09C7\u0996\u09BE\u09B2\u09C7: Settings \u2192 Apps \u2192 ${esc2(APP_NAME)} \u2192 \u22EE \u2192 <b>Allow restricted settings</b>, \u09A4\u09BE\u09B0\u09AA\u09B0 \u0986\u09AC\u09BE\u09B0 \u099A\u09C7\u09B7\u09CD\u099F\u09BE \u0995\u09B0\u09C1\u09A8\u0964<br>
        \u09B8\u09AC\u099A\u09C7\u09AF\u09BC\u09C7 \u09B8\u09B9\u099C: \u09B2\u09CD\u09AF\u09BE\u09AA\u099F\u09AA \u09A5\u09C7\u0995\u09C7 <b>tools/tv-setup/setup-tv.bat</b> \u099A\u09BE\u09B2\u09BE\u09A8 \u2014 \u09B8\u09AC \u09A8\u09BF\u099C\u09C7 \u0995\u09B0\u09C7 \u09A6\u09C7\u09AC\u09C7\u0964 \u0985\u09A5\u09AC\u09BE \u09B9\u09BE\u09A4\u09C7:<br>
        <code>adb shell settings put secure enabled_accessibility_services ${PKG}/com.atithitv.launcher.HomeGuardService</code><br>
        <code>adb shell settings put secure accessibility_enabled 1</code></div>`}
    </div>`;
    }
    const safeJson = (s) => {
      try {
        return JSON.parse(s);
      } catch (e) {
        return {};
      }
    };
    function saveTvConfig() {
      return __async(this, null, function* () {
        const room = $("#in-room").value.trim();
        const hotelCode = $("#in-hotel").value.trim().toUpperCase();
        if (cfg.serverLocked && !hotelCode) {
          viewRender = () => renderTvAdmin("\u2716 \u099F\u09BF\u09AD\u09BF \u099F\u09CB\u0995\u09C7\u09A8 \u09A6\u09BF\u09A8 \u2014 \u09EC \u0985\u0999\u09CD\u0995\u09C7\u09B0 \u099F\u09CB\u0995\u09C7\u09A8 \u09B8\u09C1\u09AA\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09A6\u09C7\u09AC\u09C7\u09A8");
          return rerenderView('[data-key="hcode"]');
        }
        if (!room) {
          viewRender = () => renderTvAdmin("\u2716 \u09B0\u09C1\u09AE \u09A8\u09AE\u09CD\u09AC\u09B0 \u09A6\u09BF\u09A8");
          return rerenderView('[data-key="room"]');
        }
        let srv = cfg.serverLocked ? cfg.serverUrl : $("#in-srv").value.trim().replace(/\/+$/, "");
        if (srv && !/^https?:\/\//.test(srv)) srv = "http://" + srv;
        if (/^http:\/\/\d+\.\d+\.\d+\.\d+$/.test(srv)) srv += ":8080";
        if (A) {
          A.setConfig(JSON.stringify({ room, serverUrl: srv, hotelCode }));
          cfg = loadConfig();
        } else {
          cfg.room = room;
          cfg.hotelCode = hotelCode;
          store.set("browserHotel", hotelCode);
          if (srv) cfg.serverUrl = srv;
          store.set("browserRoom", room);
        }
        const target = apiBase();
        if (cfg.standalone) yield new Promise((r) => setTimeout(r, 400));
        let msg;
        try {
          const r = yield fetch(target + "/api/tv/state?hotel=" + encodeURIComponent(hotelCode) + "&room=" + encodeURIComponent(room) + "&device=" + encodeURIComponent(cfg.deviceId), { cache: "no-store" });
          const s = yield r.json();
          const hn = s.hotelName ? ` (${s.hotelName})` : "";
          msg = r.ok ? s.known ? `\u2714 \u09B8\u0982\u09AF\u09CB\u0997 \u09A0\u09BF\u0995 \u0986\u099B\u09C7 \u2014 ${hn ? "\u09B9\u09CB\u099F\u09C7\u09B2" + hn + ", " : ""}\u09B0\u09C1\u09AE ${room}` : `\u26A0 \u09B8\u0982\u09AF\u09CB\u0997 \u09A0\u09BF\u0995 \u0986\u099B\u09C7${hn}, \u0995\u09BF\u09A8\u09CD\u09A4\u09C1 \u09B0\u09C1\u09AE ${room} \u098F\u0987 \u09B9\u09CB\u099F\u09C7\u09B2\u09C7\u09B0 \u09A4\u09BE\u09B2\u09BF\u0995\u09BE\u09AF\u09BC \u09A8\u09C7\u0987` : "\u2716 \u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0 \u0989\u09A4\u09CD\u09A4\u09B0 \u09A6\u09BF\u09AF\u09BC\u09C7\u099B\u09C7: " + (s.error || r.status);
          if (r.ok && cfg.standalone) msg += " (\u098F\u0987 \u099F\u09BF\u09AD\u09BF\u0987 \u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0)";
        } catch (e) {
          msg = cfg.serverLocked ? "\u2716 \u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0\u09C7 \u09AA\u09CC\u0981\u099B\u09BE\u09A8\u09CB \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF \u2014 \u099F\u09BF\u09AD\u09BF\u09B0 \u0987\u09A8\u09CD\u099F\u09BE\u09B0\u09A8\u09C7\u099F \u09A6\u09C7\u0996\u09C1\u09A8\u0964 \u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0 \u0998\u09C1\u09AE\u09BF\u09AF\u09BC\u09C7 \u09A5\u09BE\u0995\u09B2\u09C7 \u09E7 \u09AE\u09BF\u09A8\u09BF\u099F \u09AA\u09B0 \u0986\u09AC\u09BE\u09B0 \u099A\u09BE\u09AA\u09C1\u09A8\u0964" : "\u2716 \u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0\u09C7 \u09AA\u09CC\u0981\u099B\u09BE\u09A8\u09CB \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF: " + target + " \u2014 \u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0\u09C7\u09B0 \u0998\u09B0 \u0996\u09BE\u09B2\u09BF \u09B0\u09BE\u0996\u09B2\u09C7 \u098F\u0987 \u099F\u09BF\u09AD\u09BF\u0987 \u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0 \u09B9\u09AC\u09C7";
        }
        reconnect();
        viewRender = () => renderTvAdmin(msg);
        rerenderView('[data-key="save"]');
      });
    }
    function renderNotices() {
      const list = state && state.notices || [];
      const ticker = list.filter((n) => n.style === "ticker").map((n) => tr(n.text)).filter(Boolean);
      const tk2 = $("#ticker");
      if (ticker.length) {
        const text = ticker.join("     \u2726     ");
        $(".ticker-label", tk2).textContent = t("notice");
        const span = $("#ticker-text");
        if (span.textContent !== text) {
          span.textContent = text;
          span.style.setProperty("--dur", Math.max(15, text.length * 0.25) + "s");
        }
        tk2.classList.remove("hidden");
      } else tk2.classList.add("hidden");
      if (document.body) document.body.classList.toggle("tk-on", !!ticker.length);
      showNextPopup();
    }
    function showNextPopup() {
      if (!popupEl.classList.contains("hidden")) return;
      const n = (state && state.notices || []).find((x) => x.style === "popup" && !dismissed.includes(x.id));
      if (!n) return;
      popupEl.innerHTML = `<div class="notice-card"><div class="tag">${t("notice")}</div><p>${esc2(tr(n.text))}</p>
      <button class="btn primary f" data-act="dismiss" data-id="${n.id}">${t("ok")}</button></div>`;
      popupEl.classList.remove("hidden");
      focused = null;
      ensureFocus();
    }
    function dismissPopup(id) {
      dismissed.push(Number(id));
      dismissed = dismissed.slice(-100);
      store.set("dismissed", dismissed);
      popupEl.classList.add("hidden");
      popupEl.innerHTML = "";
      focused = null;
      ensureFocus();
      showNextPopup();
    }
    function activate(el) {
      if (!el) return;
      if (el.tagName === "INPUT") {
        el.focus();
        try {
          el.select();
        } catch (e) {
        }
        return;
      }
      const tile = el.dataset.tile;
      if (tile) {
        if (tile === "livetv") openLiveTv();
        else if (tile === "youtube" || tile === "netflix" || tile === "prime") launchApp(tile);
        else if (tile === "roomservice") openRoomService();
        else if (tile === "requests") openRequests();
        else if (tile === "bill") openBill();
        else if (tile === "cast") openCast();
        else if (tile === "services") openServices();
        else if (tile === "nearby") openNearby();
        else if (tile === "lang") {
          lang = lang === "bn" ? "en" : "bn";
          store.set("lang", lang);
          document.documentElement.lang = lang;
          renderAll();
        } else if (tile === "settings") openPin();
        return;
      }
      const act = el.dataset.act;
      if (act === "rq" || act === "rqp" || act === "rqx") return rqActivate(el);
      if (act === "inc" || act === "dec") {
        const id = Number(el.dataset.id);
        cart[id] = Math.max(0, Math.min(20, (cart[id] || 0) + (act === "inc" ? 1 : -1)));
        rerenderView(cart[id] === 0 && act === "dec" ? `[data-key="m${id}+"]` : null);
      } else if (act === "send") placeOrder();
      else if (act === "pin") pinKey(el.dataset.k);
      else if (act === "dismiss") dismissPopup(el.dataset.id);
      else if (act === "play") playChannel(Number(el.dataset.i));
      else if (act === "srexplore") {
        hideSrMenu();
        if (!(A && A.openTvHome && A.openTvHome())) toast(t("noApp"));
      } else if (act === "srlive") {
        hideSrMenu();
        openLiveTv();
      } else if (act === "sryt") {
        hideSrMenu();
        launchApp("youtube");
      } else if (act === "srclose") hideSrMenu();
      else if (act === "castapp") {
        if (!(A && (A.openCastApp ? A.openCastApp(el.dataset.pkg) : A.launchApp(el.dataset.pkg)))) toast(t("noApp"));
      } else if (act === "tuner") {
        const lt = state && state.content && state.content.liveTv || {};
        if (!(A && A.openLiveTv(lt.package || ""))) toast(t("noApp"));
      } else if (act === "input") {
        const lt = state && state.content && state.content.liveTv || {};
        if (!(A && A.openTvInput(el.dataset.id, lt.package || ""))) toast(t("noApp"));
      } else if (act === "inputmenu") {
        if (!(A && A.openInputMenu && A.openInputMenu())) toast(t("noApp"));
      } else if (act === "save") saveTvConfig();
      else if (act === "net") {
        if (!(A && A.openNetworkSettings())) toast("\u09B6\u09C1\u09A7\u09C1 \u099F\u09BF\u09AD\u09BF\u09A4\u09C7 \u0995\u09BE\u099C \u0995\u09B0\u09C7");
      } else if (act === "settings") {
        if (!(A && A.openSettings())) toast("\u09B6\u09C1\u09A7\u09C1 \u099F\u09BF\u09AD\u09BF\u09A4\u09C7 \u0995\u09BE\u099C \u0995\u09B0\u09C7");
      } else if (act === "reload") location.reload();
      else if (act === "sethome") {
        if (!A.requestHomeRole()) toast("\u098F\u0987 \u099F\u09BF\u09AD\u09BF\u09A4\u09C7 \u09B8\u09C7\u099F\u09BF\u0982\u09B8 \u0996\u09CB\u09B2\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF \u2014 \u09A8\u09BF\u099A\u09C7\u09B0 adb \u0995\u09AE\u09BE\u09A8\u09CD\u09A1 \u09A6\u09BF\u09A8");
      } else if (act === "setguard") {
        if (!A.requestHomeGuard()) toast("\u098F\u0987 \u099F\u09BF\u09AD\u09BF\u09A4\u09C7 \u09B8\u09C7\u099F\u09BF\u0982\u09B8 \u0996\u09CB\u09B2\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF \u2014 \u09A8\u09BF\u099A\u09C7\u09B0 adb \u0995\u09AE\u09BE\u09A8\u09CD\u09A1 \u09A6\u09BF\u09A8");
      } else if (act === "setauto") {
        if (!A.requestAutoStart()) toast("\u098F\u0987 \u099F\u09BF\u09AD\u09BF\u09A4\u09C7 \u09B8\u09C7\u099F\u09BF\u0982\u09B8 \u0996\u09CB\u09B2\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF \u2014 \u09A8\u09BF\u099A\u09C7\u09B0 adb \u0995\u09AE\u09BE\u09A8\u09CD\u09A1 \u09A6\u09BF\u09A8");
      } else if (act === "exit") {
        reportAlert("exit", "\u0985\u09CD\u09AF\u09BE\u09AA \u09A5\u09C7\u0995\u09C7 \u09AC\u09C7\u09B0 \u09B9\u0993\u09AF\u09BC\u09BE (\u099F\u09BF\u09AD\u09BF \u09B0\u09BF\u09B8\u09CD\u099F\u09BE\u09B0\u09CD\u099F\u09C7 \u09AB\u09BF\u09B0\u09AC\u09C7)");
        if (!(A && A.exitLauncher())) toast("\u09B6\u09C1\u09A7\u09C1 \u099F\u09BF\u09AD\u09BF\u09A4\u09C7 \u0995\u09BE\u099C \u0995\u09B0\u09C7");
      } else if (act === "disable") {
        if (!A) toast("\u09B6\u09C1\u09A7\u09C1 \u099F\u09BF\u09AD\u09BF\u09A4\u09C7 \u0995\u09BE\u099C \u0995\u09B0\u09C7");
        else if (A.disableLauncherPermanently()) reportAlert("exit", "\u09B2\u099E\u09CD\u099A\u09BE\u09B0 \u09B8\u09CD\u09A5\u09BE\u09AF\u09BC\u09C0\u09AD\u09BE\u09AC\u09C7 \u09AC\u09A8\u09CD\u09A7 \u0995\u09B0\u09BE \u09B9\u09AF\u09BC\u09C7\u099B\u09C7");
        else {
          viewRender = () => renderTvAdmin("\u2716 \u099F\u09BF\u09AD\u09BF\u09B0 \u09A8\u09BF\u099C\u09C7\u09B0 \u09B9\u09CB\u09AE \u09B8\u09CD\u0995\u09CD\u09B0\u09BF\u09A8 \u09AC\u09A8\u09CD\u09A7 \u0986\u099B\u09C7, \u09A4\u09BE\u0987 \u09B9\u09CB\u099F\u09C7\u09B2 \u09B2\u099E\u09CD\u099A\u09BE\u09B0 \u09AC\u09A8\u09CD\u09A7 \u0995\u09B0\u09B2\u09C7 \u09B8\u09CD\u0995\u09CD\u09B0\u09BF\u09A8 \u0995\u09BE\u09B2\u09CB \u09B9\u09AF\u09BC\u09C7 \u09AF\u09BE\u09AC\u09C7\u0964 \u0986\u0997\u09C7 \u09B2\u09CD\u09AF\u09BE\u09AA\u099F\u09AA \u09A5\u09C7\u0995\u09C7 restore-tv.bat \u099A\u09BE\u09B2\u09BE\u09A8, \u09A4\u09BE\u09B0\u09AA\u09B0 \u098F\u099F\u09BE \u099A\u09BE\u09AA\u09C1\u09A8\u0964");
          rerenderView('[data-key="disable"]');
        }
      } else if (act === "enable") {
        if (A) A.enableLauncher();
        viewRender = () => renderTvAdmin("\u09B2\u099E\u09CD\u099A\u09BE\u09B0 \u0986\u09AC\u09BE\u09B0 Home \u0985\u09CD\u09AF\u09BE\u09AA \u09B9\u09BF\u09B8\u09C7\u09AC\u09C7 \u099A\u09BE\u09B2\u09C1 \u09B9\u09AF\u09BC\u09C7\u099B\u09C7");
        rerenderView();
      }
    }
    function back() {
      if (usbAsking()) {
        usbCancel();
        return true;
      }
      if (saverOn()) {
        hideSaver();
        return true;
      }
      if (srMenuOpen() && !viewName) {
        hideSrMenu();
        return true;
      }
      if (playing) {
        stopPlayer();
        return true;
      }
      if (!popupEl.classList.contains("hidden")) {
        const b = popupEl.querySelector('[data-act="dismiss"]');
        if (b) dismissPopup(b.dataset.id);
        return true;
      }
      if (viewName === "requests" && rqPick) {
        rqPick = null;
        rerenderView();
        return true;
      }
      if (viewName) {
        closeView();
        return true;
      }
      return false;
    }
    function goHome() {
      if (saverOn()) hideSaver();
      if (srMenuOpen()) hideSrMenu();
      lastKey = Date.now();
      if (playing) stopPlayer();
      if (viewName) closeView();
      ensureFocus('[data-tile="livetv"]');
    }
    let seq = [];
    document.addEventListener("keydown", (e) => {
      lastKey = Date.now();
      if (saverOn()) {
        e.preventDefault();
        hideSaver();
        return;
      }
      const k = e.key;
      const inInput = document.activeElement && document.activeElement.tagName === "INPUT";
      const combo = state && state.tv && state.tv.combo || ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "Enter"];
      if (!viewName && popupEl.classList.contains("hidden")) {
        seq.push(k === "Select" ? "Enter" : k);
        seq = seq.slice(-combo.length);
        if (seq.join() === combo.join()) {
          seq = [];
          e.preventDefault();
          openPin();
          return;
        }
      }
      if (KIND() === "showroom" && !viewName && popupEl.classList.contains("hidden")) {
        if (!srMenuOpen()) {
          e.preventDefault();
          showSrMenu();
          return;
        }
        resetSrMenu();
      }
      if (viewName === "pin" && /^\d$/.test(k)) {
        e.preventDefault();
        pinKey(k);
        return;
      }
      switch (k) {
        case "ArrowUp":
          e.preventDefault();
          move("up");
          break;
        case "ArrowDown":
          e.preventDefault();
          move("down");
          break;
        case "ArrowLeft":
          if (inInput) return;
          e.preventDefault();
          move("left");
          break;
        case "ArrowRight":
          if (inInput) return;
          e.preventDefault();
          move("right");
          break;
        case "Enter":
        case "Select":
        case " ":
          if (inInput && k === " ") return;
          e.preventDefault();
          if (inInput) {
            document.activeElement.blur();
            move("down");
          } else activate(focused);
          break;
        case "Escape":
        case "GoBack":
        case "BrowserBack":
          e.preventDefault();
          back();
          break;
        case "Backspace":
          if (inInput) return;
          e.preventDefault();
          back();
          break;
        default:
      }
      if (viewName === "pin") resetPinIdle();
    });
    document.addEventListener("click", (e) => {
      lastKey = Date.now();
      if (saverOn()) {
        hideSaver();
        return;
      }
      const el = e.target.closest(".f");
      if (el) {
        setFocus(el);
        activate(el);
      }
    });
    let ws = null, wsOk = false, lastPollOk = false, reconnectTimer = null;
    function wsUrl() {
      const q = qs({ hotel: cfg.hotelCode || "", room: cfg.room, device: cfg.deviceId, version: String(cfg.versionName || ""), model: String(cfg.model || ""), lan: String(cfg.ip || "") });
      return apiBase().replace(/^http/, "ws") + "/ws/tv?" + q;
    }
    function connect() {
      clearTimeout(reconnectTimer);
      if (!apiBase() || !cfg.room || cfg.standalone) {
        setConn();
        return;
      }
      try {
        ws = new WebSocket(wsUrl());
      } catch (e) {
        reconnectTimer = setTimeout(connect, 1e4);
        return;
      }
      const me = ws;
      ws.onopen = () => {
        wsOk = true;
        setConn();
        flushOutbox();
      };
      ws.onmessage = (ev) => {
        let msg;
        try {
          msg = JSON.parse(ev.data);
        } catch (e) {
          return;
        }
        if (msg.type === "state") applyState(msg.state);
        else if (msg.type === "queue") {
          if (serverState) serverState.queue = msg.queue;
          if (state) state.queue = msg.queue;
          widgetTick();
        } else if (msg.type === "command") runCommand(msg);
      };
      ws.onclose = () => {
        if (me !== ws) return;
        wsOk = false;
        setConn();
        reconnectTimer = setTimeout(connect, 5e3);
      };
      ws.onerror = () => {
      };
    }
    function reconnect() {
      if (ws) {
        const old = ws;
        ws = null;
        try {
          old.close();
        } catch (e) {
        }
      }
      wsOk = false;
      connect();
      poll();
    }
    function poll() {
      return __async(this, null, function* () {
        if (!apiBase() || !cfg.room) return;
        try {
          const q = qs({ hotel: cfg.hotelCode || "", room: cfg.room, device: cfg.deviceId, version: String(cfg.versionName || ""), model: String(cfg.model || ""), lan: String(cfg.ip || "") });
          const r = yield fetch(apiBase() + "/api/tv/state?" + q, { cache: "no-store" });
          if (r.status === 403 || r.status === 404 || r.status === 429) {
            const j = yield r.json().catch(() => ({}));
            showTokenProblem(j.error || String(r.status));
            throw new Error(r.status);
          }
          if (!r.ok) throw new Error(r.status);
          const s = yield r.json();
          showTokenProblem("");
          lastPollOk = true;
          applyState(s);
          for (const c of s.commands || []) runCommand(c);
          flushOutbox();
        } catch (e) {
          lastPollOk = false;
        }
        setConn();
      });
    }
    function setConn() {
      const el = $("#conn");
      el.className = wsOk || lastPollOk ? "on" : apiBase() ? "off" : "";
    }
    function showTokenProblem(msg) {
      let el = document.getElementById("tokenerr");
      if (!msg) {
        if (el) el.remove();
        return;
      }
      if (!el) {
        el = document.createElement("div");
        el.id = "tokenerr";
        document.body.appendChild(el);
      }
      el.innerHTML = `<div class="te-in"><div class="te-t">\u26A0 ${esc2(msg)}</div>
      <div class="te-s">\u099F\u09BF\u09AD\u09BF-\u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u0996\u09C1\u09B2\u09C7 (\u09B0\u09BF\u09AE\u09CB\u099F\u09C7 \u2191 \u2191 \u2193 \u2193 \u2190 \u2192 OK) \u09B8\u09A0\u09BF\u0995 \u099F\u09BF\u09AD\u09BF \u099F\u09CB\u0995\u09C7\u09A8 \u09A6\u09BF\u09A8 \xB7 Open TV admin and enter this TV's token</div></div>`;
    }
    function applyState(s) {
      if (!s || String(s.room) !== String(cfg.room)) return;
      if (s.tvToken && s.tvToken !== cfg.hotelCode) {
        if (A && A.setConfig) {
          try {
            A.setConfig(JSON.stringify({ hotelCode: s.tvToken }));
            cfg = loadConfig();
          } catch (e) {
          }
        } else {
          cfg.hotelCode = s.tvToken;
          store.set("browserHotel", s.tvToken);
        }
        setTimeout(reconnect, 500);
      }
      const prevGuestKey = state && state.guest ? state.guest.name + "|" + state.guest.checkinAt : "";
      const nextGuestKey = s.guest ? s.guest.name + "|" + s.guest.checkinAt : "";
      serverOffset = (s.serverTime || Date.now()) - Date.now();
      serverState = s;
      state = usbWrap(s);
      store.set("state", s);
      setTimeout(urgentTick, 0);
      applyBrand(s.brand || null);
      setTimeout(wmTick, 0);
      store.set("lastSync", Date.now());
      const prevPlace = weather ? weather.lat + "," + weather.lon : "";
      const place = weatherPlace();
      if (place && prevPlace !== place.lat + "," + place.lon) setTimeout(loadWeather, 0);
      const defLang = (s.content || {}).defaultLang === "en" ? "en" : "bn";
      if (prevGuestKey !== nextGuestKey) {
        cart = {};
        dismissed = [];
        store.set("dismissed", dismissed);
        lang = s.guest && s.guest.language || defLang;
        store.set("lang", lang);
      } else if (!s.guest && store.get("defLang", "") !== defLang) {
        lang = defLang;
        store.set("lang", lang);
      }
      store.set("defLang", defLang);
      if ((s.kind || "hotel") !== "hotel") {
        const sl = ((s.content || {}).signage || {}).lang === "bn" ? "bn" : "en";
        if (lang !== sl) {
          lang = sl;
          store.set("lang", lang);
        }
      }
      if (A && A.setMode) {
        try {
          A.setMode(s.kind || "hotel", Number(((s.content || {}).showroom || {}).idleMinutes) || 3);
        } catch (e) {
        }
      }
      if (A && s.tv) {
        try {
          A.applyTvSettings(JSON.stringify({ maxVolume: s.tv.maxVolume, kiosk: s.tv.kiosk }));
        } catch (e) {
        }
      }
      if (A && location.protocol === "file:" && apiBase() && !switchedToServer && Date.now() - store.get("liveTryAt", 0) > 18e4) {
        switchedToServer = true;
        store.set("liveTryAt", Date.now());
        location.replace(apiBase() + "/tv/");
        return;
      }
      renderAll();
    }
    let switchedToServer = false;
    function renderAll() {
      document.documentElement.lang = lang;
      renderHome();
      if (viewRender && viewName !== "pin" && viewName !== "tvadmin") rerenderView();
      renderNotices();
    }
    function runCommand(c) {
      let ok = true, message = "";
      try {
        if (c.command === "reload") {
          setTimeout(() => location.reload(), 300);
        } else if (c.command === "restart") {
          if (A) setTimeout(() => A.restartApp(), 300);
          else setTimeout(() => location.reload(), 300);
        } else if (c.command === "update") {
          if (!A) {
            ok = false;
            message = "browser";
          } else {
            const u = BRAND === "rangs" ? c.args.rangs : SIGNAGE_APP ? c.args.signage : c.args.url ? c.args : null;
            if (!u) {
              ok = false;
              message = "no APK for this app on the server";
            } else if (Number(u.versionCode) <= Number(cfg.versionCode)) {
              message = "already up to date";
            } else message = A.installUpdate(abs(u.url), Number(u.versionCode), u.sha256 || "");
          }
        } else if (c.command === "screenOff" || c.command === "screenOn") {
          if (KIND() === "hotel") {
            ok = false;
            message = "signage only";
          } else {
            manualPower = { on: c.command === "screenOn", at: now() };
            store.set("manualPower", manualPower);
            powerTick();
            message = powerOn ? "on" : "off";
          }
        } else if (c.command === "usbOff") {
          if (A && A.usbOff) {
            A.usbOff();
            setTimeout(usbTick, 200);
            message = "ok";
          } else {
            ok = false;
            message = "no pendrive support in this app";
          }
        } else if (c.command === "identify") {
          identifyUntil = Date.now() + 15e3;
          screenLabel();
          setTimeout(screenLabel, 15100);
          message = "ok";
        } else if (c.command === "screenshot") {
          const shot = A && A.screenshot ? A.screenshot() : "";
          if (shot && ws && wsOk) {
            ws.send(JSON.stringify({ type: "screenshot", jpeg: shot }));
            message = "ok";
          } else {
            ok = false;
            message = "needs Atithi Signage 1.1";
          }
        } else if (c.command === "clearGuestData") {
          cart = {};
          dismissed = [];
          store.set("dismissed", dismissed);
          outbox = outbox.filter((o) => o.room !== cfg.room);
          store.set("outbox", outbox);
          if (A) {
            message = A.clearGuestData(JSON.stringify(c.args.packages || []));
            ok = message === "ok";
          } else {
            ok = false;
            message = "browser";
          }
          goHome();
        } else {
          ok = false;
          message = "unknown";
        }
      } catch (e) {
        ok = false;
        message = String(e && e.message || e);
      }
      if (ws && wsOk) ws.send(JSON.stringify({ type: "commandResult", id: c.id, command: c.command, ok, message }));
      else if (apiBase()) fetch(apiBase() + "/api/tv/result", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ hotel: cfg.hotelCode || "", room: cfg.room, id: c.id, command: c.command, ok, message }) }).catch(() => {
      });
    }
    function sha256(ascii) {
      const rr = (v, a) => v >>> a | v << 32 - a;
      const K = [], H = [];
      let p = 2, n = 0;
      const isPrime = (x) => {
        for (let i = 2; i * i <= x; i++) if (x % i === 0) return false;
        return true;
      };
      while (n < 64) {
        if (isPrime(p)) {
          if (n < 8) H[n] = Math.pow(p, 1 / 2) * 4294967296 | 0;
          K[n++] = Math.pow(p, 1 / 3) * 4294967296 | 0;
        }
        p++;
      }
      const bytes = unescape(encodeURIComponent(ascii));
      const words = [];
      const bitLen = bytes.length * 8;
      let str = bytes + "\x80";
      while (str.length % 64 - 56) str += "\0";
      for (let i = 0; i < str.length; i++) words[i >> 2] |= str.charCodeAt(i) << (3 - i) % 4 * 8;
      words[words.length] = bitLen / 4294967296 | 0;
      words[words.length] = bitLen;
      let hash = H.slice(0, 8);
      for (let j = 0; j < words.length; ) {
        const w = words.slice(j, j += 16);
        const old = hash.slice(0);
        for (let i = 0; i < 64; i++) {
          const w15 = w[i - 15], w2 = w[i - 2];
          const a = hash[0], e = hash[4];
          const t1 = hash[7] + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + (e & hash[5] ^ ~e & hash[6]) + K[i] + (w[i] = i < 16 ? w[i] : w[i - 16] + (rr(w15, 7) ^ rr(w15, 18) ^ w15 >>> 3) + w[i - 7] + (rr(w2, 17) ^ rr(w2, 19) ^ w2 >>> 10) | 0);
          const t2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + (a & hash[1] ^ a & hash[2] ^ hash[1] & hash[2]);
          hash = [t1 + t2 | 0].concat(hash);
          hash[4] = hash[4] + t1 | 0;
          hash.length = 8;
        }
        for (let i = 0; i < 8; i++) hash[i] = hash[i] + old[i] | 0;
      }
      let out = "";
      for (let i = 0; i < 8; i++) for (let j = 3; j + 1; j--) {
        const b = hash[i] >> j * 8 & 255;
        out += (b < 16 ? "0" : "") + b.toString(16);
      }
      return out;
    }
    window.HotelTV = {
      back,
      home: goHome,
      configChanged() {
        cfg = loadConfig();
        reconnect();
        renderAll();
      },
      resumed() {
        if (viewName === "tvadmin") {
          viewRender = () => renderTvAdmin();
          rerenderView();
        }
        if (KIND() === "showroom") {
          if (viewName && viewName !== "tvadmin" && viewName !== "pin") closeView();
          hideSrMenu();
        }
      },
      _sha256: sha256
    };
    renderAll();
    loadWeather();
    setInterval(loadWeather, 15 * 60 * 1e3);
    if (!cfg.room || !apiBase() || cfg.serverLocked && !cfg.hotelCode) openTvAdmin();
    else {
      const st = setupStatus();
      if (st && !((st.isDefaultHome || st.homeGuard) && st.canAutoStart) && !store.get("setupShown2", false)) {
        store.set("setupShown2", true);
        openTvAdmin();
      }
    }
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) {
        lastKey = Date.now();
        if (saverOn()) hideSaver();
      }
      if (!document.hidden && viewName === "tvadmin") {
        viewRender = () => renderTvAdmin();
        rerenderView();
      }
    });
    connect();
    poll();
    setInterval(() => {
      if (!wsOk) poll();
    }, cfg.standalone ? 3e3 : 3e4);
    setInterval(() => {
      if (ws && wsOk) ws.send(JSON.stringify({ type: "heartbeat", version: cfg.versionName }));
      flushOutbox();
      flushPlays();
      sendStatus();
    }, 6e4);
    setTimeout(() => {
      try {
        if (A && A.pageReady) A.pageReady();
      } catch (e) {
      }
    }, 0);
    setInterval(promoTick, 1e3);
    setInterval(slideTick, 1e3);
    setInterval(powerTick, 2e4);
    setInterval(() => noticeTick(false), 1e3);
    setInterval(widgetTick, 1e3);
    setInterval(() => {
      if (KIND() === "signage" && !viewName) renderPlayerHome();
    }, 3e4);
    setInterval(() => {
      tickClock();
      const lock = store.get("pinLock", { until: 0 });
      if (viewName === "pin" && lock.until && lock.until < Date.now() + 1e3) {
        viewRender = () => renderPin();
        rerenderView();
      }
    }, 2e4);
  })();
})();
