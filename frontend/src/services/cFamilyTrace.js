const LIMITS = {
  maxCodeChars: 20000,
  maxTokens: 10000,
  maxSteps: 600,
  maxOutputChars: 10000,
  maxItems: 30,
  maxHeapObjects: 80,
  maxStackDepth: 60,
  maxOperations: 500000,
  maxParseDepth: 100,
}

const TYPES = new Set(['int', 'float', 'double', 'char', 'bool', 'void', 'string', 'auto'])
const TYPE_MODIFIERS = new Set(['const', 'signed', 'unsigned', 'long', 'short'])
const UNSUPPORTED_SYNTAX = new Set(['class', 'struct', 'union', 'enum', 'template', 'namespace', 'switch', 'case', 'default', 'new', 'delete', 'try', 'catch', 'throw', 'do', 'goto', 'typedef', 'static', 'virtual', 'public', 'private', 'protected', 'this'])
const OPERATORS = ['>>=', '<<=', '++', '--', '+=', '-=', '*=', '/=', '%=', '==', '!=', '<=', '>=', '&&', '||', '<<', '>>', '::', '->']
const PRECEDENCE = { '=': 1, '+=': 1, '-=': 1, '*=': 1, '/=': 1, '%=': 1, '||': 2, '&&': 3, '==': 4, '!=': 4, '<': 5, '<=': 5, '>': 5, '>=': 5, '<<': 6, '>>': 6, '+': 7, '-': 7, '*': 8, '/': 8, '%': 8 }
const ENDL = Symbol('endl')
const EOF = '\0'

class TraceIssue extends Error {
  constructor(type, message, line = 1) {
    super(message)
    this.type = type
    this.line = line
  }
}

class StopRun extends Error {}

function decodeEscape(text, line) {
  let value = ''
  for (let index = 0; index < text.length; index += 1) {
    if (text[index] !== '\\') {
      value += text[index]
      continue
    }
    index += 1
    if (index >= text.length) throw new TraceIssue('SyntaxError', 'Incomplete escape sequence.', line)
    const escaped = { n: '\n', r: '\r', t: '\t', '0': '\0', '\\': '\\', '"': '"', "'": "'" }[text[index]]
    value += escaped ?? text[index]
  }
  return value
}

function prepareSource(source, language) {
  const allowed = language === 'c'
    ? new Set(['stdio.h'])
    : new Set(['iostream', 'string', 'cstdio'])
  return source.split('\n').map((line, index) => {
    if (!line.trimStart().startsWith('#')) return line
    const include = /^\s*#\s*include\s*<([^>]+)>\s*$/.exec(line)
    if (include && allowed.has(include[1])) return ' '.repeat(line.length)
    throw new TraceIssue('UnsupportedSyntax', 'Only the standard input/output headers supported by this tracer may be included.', index + 1)
  }).join('\n')
}

function tokenize(source) {
  const tokens = []
  let offset = 0
  let line = 1
  let column = 1
  const advance = (count = 1) => {
    for (let index = 0; index < count; index += 1) {
      if (source[offset] === '\n') { line += 1; column = 1 } else column += 1
      offset += 1
    }
  }
  const add = (type, value, tokenLine = line, tokenColumn = column, extra = {}) => {
    tokens.push({ type, value, line: tokenLine, column: tokenColumn, ...extra })
    if (tokens.length > LIMITS.maxTokens) throw new TraceIssue('UnsupportedSyntax', 'Program is too large for the educational C/C++ tracer.', tokenLine)
  }

  while (offset < source.length) {
    const char = source[offset]
    if (/\s/.test(char)) { advance(); continue }
    if (char === '/' && source[offset + 1] === '/') {
      while (offset < source.length && source[offset] !== '\n') advance()
      continue
    }
    if (char === '/' && source[offset + 1] === '*') {
      const startLine = line
      advance(2)
      while (offset < source.length && !(source[offset] === '*' && source[offset + 1] === '/')) advance()
      if (offset >= source.length) throw new TraceIssue('SyntaxError', 'Unterminated block comment.', startLine)
      advance(2)
      continue
    }
    const tokenLine = line
    const tokenColumn = column
    if (/[A-Za-z_]/.test(char)) {
      const start = offset
      while (/[A-Za-z0-9_]/.test(source[offset] ?? '')) advance()
      add('identifier', source.slice(start, offset), tokenLine, tokenColumn)
      continue
    }
    if (/\d/.test(char) || (char === '.' && /\d/.test(source[offset + 1] ?? ''))) {
      const start = offset
      if (char === '0' && /[xXbB]/.test(source[offset + 1] ?? '')) {
        throw new TraceIssue('UnsupportedSyntax', 'Only decimal numeric literals are supported.', tokenLine)
      }
      while (/[0-9]/.test(source[offset] ?? '')) advance()
      if (source[offset] === '.') {
        advance()
        while (/[0-9]/.test(source[offset] ?? '')) advance()
      }
      if (/[eE]/.test(source[offset] ?? '')) {
        advance()
        if (/[+-]/.test(source[offset] ?? '')) advance()
        if (!/[0-9]/.test(source[offset] ?? '')) throw new TraceIssue('SyntaxError', 'Malformed numeric literal.', tokenLine)
        while (/[0-9]/.test(source[offset] ?? '')) advance()
      }
      if (/[fFlLuU]/.test(source[offset] ?? '')) advance()
      const raw = source.slice(start, offset)
      const value = Number(raw.replace(/[fFlLuU]$/, ''))
      if (!Number.isFinite(value)) throw new TraceIssue('UnsupportedSyntax', 'Only finite decimal numeric literals are supported.', tokenLine)
      const suffix = /[fFlLuU]$/.exec(raw)?.[0]
      const numericType = /[.eE]/.test(raw) ? (suffix?.toLowerCase() === 'f' ? 'float' : 'double') : 'int'
      add('number', value, tokenLine, tokenColumn, { numericType })
      continue
    }
    if (char === '"' || char === "'") {
      const quote = char
      advance()
      let raw = ''
      while (offset < source.length && source[offset] !== quote) {
        if (source[offset] === '\n') throw new TraceIssue('SyntaxError', 'String literals cannot span lines.', tokenLine)
        if (source[offset] === '\\' && offset + 1 < source.length) {
          raw += source[offset] + source[offset + 1]
          advance(2)
        } else {
          raw += source[offset]
          advance()
        }
      }
      if (source[offset] !== quote) throw new TraceIssue('SyntaxError', 'Unterminated string literal.', tokenLine)
      advance()
      const value = decodeEscape(raw, tokenLine)
      if (quote === "'" && value.length !== 1) throw new TraceIssue('UnsupportedSyntax', 'Character literals must contain exactly one character.', tokenLine)
      add(quote === "'" ? 'character' : 'string', value, tokenLine, tokenColumn)
      continue
    }
    const operator = OPERATORS.find((item) => source.startsWith(item, offset))
    if (operator) {
      add('symbol', operator, tokenLine, tokenColumn)
      advance(operator.length)
      continue
    }
    if ('{}()[];,?:.+-*/%<>=!&'.includes(char)) {
      add('symbol', char, tokenLine, tokenColumn)
      advance()
      continue
    }
    throw new TraceIssue('UnsupportedSyntax', `Unsupported token '${char}'.`, tokenLine)
  }
  tokens.push({ type: 'eof', value: EOF, line, column })
  return tokens
}

class Parser {
  constructor(tokens, language) {
    this.tokens = tokens
    this.language = language
    this.position = 0
    this.depth = 0
  }

  current(offset = 0) { return this.tokens[Math.min(this.position + offset, this.tokens.length - 1)] }
  is(value, offset = 0) { return this.current(offset).value === value }
  take() { const token = this.current(); this.position += 1; return token }
  eat(value) { if (!this.is(value)) return false; this.take(); return true }
  expect(value) {
    if (!this.is(value)) this.fail(`Expected '${value}' but found '${this.current().value}'.`)
    return this.take()
  }
  expectIdentifier() {
    if (this.current().type !== 'identifier') this.fail(`Expected an identifier but found '${this.current().value}'.`)
    return this.take()
  }
  fail(message, type = 'SyntaxError', token = this.current()) {
    throw new TraceIssue(type, message, token.line)
  }
  withDepth(callback) {
    this.depth += 1
    if (this.depth > LIMITS.maxParseDepth) this.fail('Expression or nesting depth exceeds the supported limit.', 'UnsupportedSyntax')
    try { return callback() } finally { this.depth -= 1 }
  }
  isTypeStart(offset = 0) {
    const value = this.current(offset).value
    return TYPES.has(value) || TYPE_MODIFIERS.has(value)
      || (value === 'std' && this.is('::', offset + 1) && ['string', 'vector'].includes(this.current(offset + 2).value))
  }
  parseType() {
    let constant = false
    while (TYPE_MODIFIERS.has(this.current().value)) {
      if (this.current().value === 'const') constant = true
      this.take()
    }
    if (this.is('std') && this.is('::', 1)) {
      const member = this.current(2)
      if (member.value !== 'string') this.fail(`'std::${member.value}' is not supported by the educational tracer.`, 'UnsupportedSyntax', member)
      if (this.language === 'c') this.fail('std::string is only available in the C++ subset.', 'UnsupportedSyntax', member)
      this.take(); this.take(); this.take()
      return constant ? 'const string' : 'string'
    }
    const token = this.take()
    if (!TYPES.has(token.value)) this.fail(`Unsupported type '${token.value}'.`, 'UnsupportedSyntax', token)
    if (token.value === 'auto' && this.language === 'c') this.fail('The auto type is only available in the C++ subset.', 'UnsupportedSyntax', token)
    if (token.value === 'string' && this.language === 'c') this.fail('The string type is only available in the C++ subset.', 'UnsupportedSyntax', token)
    return constant ? `const ${token.value}` : token.value
  }
  parseProgram() {
    const functions = new Map()
    const statements = []
    while (this.current().type !== 'eof') {
      if (this.is('using')) {
        this.take()
        this.expect('namespace')
        this.expect('std')
        this.expect(';')
        statements.push({ kind: 'using', line: this.current(-1)?.line ?? 1 })
      } else if (this.isTypeStart()) {
        const declaration = this.parseTopLevelDeclaration()
        if (declaration.kind === 'function') {
          if (functions.has(declaration.name)) this.fail(`Function '${declaration.name}' is defined more than once.`, 'SyntaxError')
          functions.set(declaration.name, declaration)
        } else statements.push(declaration)
      } else statements.push(this.parseStatement())
    }
    return { functions, statements }
  }
  parseTopLevelDeclaration() {
    const type = this.parseType()
    const name = this.expectDeclaratorName()
    if (this.eat('(')) {
      const params = this.parseParameters()
      this.expect(')')
      if (this.eat(';')) this.fail('Function prototypes are not supported; define the function before calling it.', 'UnsupportedSyntax')
      const body = this.parseBlock()
      return { kind: 'function', type, name: name.value, params, body, line: name.line }
    }
    return this.parseVariableDeclaration(type, name, true)
  }
  parseParameters() {
    const params = []
    if (this.is(')') || (this.is('void') && this.is(')', 1))) {
      if (this.is('void')) this.take()
      return params
    }
    do {
      const type = this.parseType()
      const name = this.expectDeclaratorName()
      let array = false
      if (this.eat('[')) { this.expect(']'); array = true }
      params.push({ name: name.value, type: array ? `${type}[]` : type, line: name.line })
    } while (this.eat(','))
    return params
  }
  parseVariableDeclaration(type, firstName, semicolon) {
    const declarations = []
    let name = firstName
    do {
      let length = null
      let array = false
      if (this.eat('[')) {
        array = true
        if (!this.is(']')) length = this.parseExpression()
        this.expect(']')
      }
      if (this.is('*') || this.is('&')) this.fail('Pointers and references are not supported by this educational tracer.', 'UnsupportedSyntax')
      let initializer = null
      let initialized = false
      if (this.eat('=')) {
        initialized = true
        initializer = this.is('{') ? this.parseInitializerList() : this.parseExpression()
      } else if (this.is('{')) {
        initialized = true
        initializer = this.parseInitializerList()
      }
      declarations.push({ name: name.value, type: array ? `${type}[]` : type, baseType: type, array, length, initializer, initialized, line: name.line })
      if (!this.eat(',')) break
      name = this.expectIdentifier()
    } while (true)
    if (semicolon) this.expect(';')
    return { kind: 'declaration', declarations, line: firstName.line }
  }
  parseInitializerList() {
    this.expect('{')
    const values = []
    if (!this.is('}')) {
      do { values.push(this.parseExpression()) } while (this.eat(',') && !this.is('}'))
    }
    this.expect('}')
    return { kind: 'arrayLiteral', values, line: this.current(-1).line }
  }
  parseBlock() {
    return this.withDepth(() => {
      const start = this.expect('{')
      const body = []
      while (!this.is('}')) {
        if (this.current().type === 'eof') this.fail("Expected '}' before end of file.", 'SyntaxError', start)
        body.push(this.parseStatement())
      }
      this.take()
      return { kind: 'block', body, line: start.line }
    })
  }
  parseStatement() {
    const token = this.current()
    if (UNSUPPORTED_SYNTAX.has(token.value)) this.fail(`'${token.value}' is not supported by the educational C/C++ tracer.`, 'UnsupportedSyntax', token)
    if (this.is(';')) { this.take(); return { kind: 'empty', line: token.line } }
    if (this.is('{')) return this.parseBlock()
    if (this.is('using')) {
      this.take(); this.expect('namespace'); this.expect('std'); this.expect(';')
      return { kind: 'using', line: token.line }
    }
    if (this.is('if')) {
      this.take(); this.expect('(')
      const condition = this.parseExpression()
      this.expect(')')
      const consequent = this.parseStatement()
      const alternate = this.eat('else') ? this.parseStatement() : null
      return { kind: 'if', condition, consequent, alternate, line: token.line }
    }
    if (this.is('while')) {
      this.take(); this.expect('(')
      const condition = this.parseExpression()
      this.expect(')')
      return { kind: 'while', condition, body: this.parseStatement(), line: token.line }
    }
    if (this.is('for')) {
      this.take(); this.expect('(')
      let initializer = null
      if (!this.is(';')) {
        if (this.isTypeStart()) {
          const type = this.parseType()
          initializer = this.parseVariableDeclaration(type, this.expectDeclaratorName(), false)
        } else initializer = { kind: 'expression', expression: this.parseExpression(), line: this.current().line }
      }
      this.expect(';')
      const condition = this.is(';') ? null : this.parseExpression()
      this.expect(';')
      const update = this.is(')') ? null : this.parseExpression()
      this.expect(')')
      return { kind: 'for', initializer, condition, update, body: this.parseStatement(), line: token.line }
    }
    if (this.is('return')) {
      this.take()
      const value = this.is(';') ? null : this.parseExpression()
      this.expect(';')
      return { kind: 'return', value, line: token.line }
    }
    if (this.is('break') || this.is('continue')) {
      const kind = this.take().value
      this.expect(';')
      return { kind, line: token.line }
    }
    if (this.isTypeStart()) {
      const type = this.parseType()
      return this.parseVariableDeclaration(type, this.expectDeclaratorName(), true)
    }
    if (this.isStream('cout')) return this.parseOutput()
    if (this.isStream('cin')) return this.parseInput()
    const expression = this.parseExpression()
    this.expect(';')
    return { kind: 'expression', expression, line: token.line }
  }
  isStream(name) {
    return (this.is('std') && this.is('::', 1) && this.is(name, 2)) || this.is(name)
  }
  consumeStream(name) {
    if (this.is('std')) { this.take(); this.take() }
    this.expect(name)
  }
  parseOutput() {
    const start = this.current()
    this.consumeStream('cout')
    const values = []
    do {
      this.expect('<<')
      values.push(this.parseExpression(7))
    } while (this.is('<<'))
    this.expect(';')
    return { kind: 'output', values, line: start.line }
  }
  parseInput() {
    const start = this.current()
    this.consumeStream('cin')
    const targets = []
    do {
      this.expect('>>')
      targets.push(this.parseExpression(7))
    } while (this.is('>>'))
    this.expect(';')
    return { kind: 'input', targets, line: start.line }
  }
  parseExpression(minimum = 0) {
    return this.withDepth(() => {
      let left = this.parsePrefix()
      while (true) {
        const operator = this.current().value
        const precedence = PRECEDENCE[operator] ?? 0
        if (precedence < minimum || precedence === 0) break
        const token = this.take()
        const right = this.parseExpression(precedence + (precedence === 1 ? 0 : 1))
        if (precedence === 1) {
          if (!['identifier', 'index'].includes(left.kind)) this.fail('The left side of an assignment must be a variable or array element.', 'SyntaxError', token)
          left = { kind: 'assignment', operator, left, right, line: token.line }
        } else left = { kind: 'binary', operator, left, right, line: token.line }
      }
      return left
    })
  }
  parsePrefix() {
    const token = this.current()
    if (UNSUPPORTED_SYNTAX.has(token.value)) this.fail(`'${token.value}' is not supported by the educational C/C++ tracer.`, 'UnsupportedSyntax', token)
    if (token.value === '*') this.fail('Pointer dereferencing is not supported by the educational C/C++ tracer.', 'UnsupportedSyntax', token)
    if (['!', '+', '-', '++', '--', '&'].includes(token.value)) {
      this.take()
      return { kind: 'unary', operator: token.value, value: this.withDepth(() => this.parsePrefix()), line: token.line }
    }
    let expression
    if (token.type === 'number') {
      this.take()
      expression = { kind: 'literal', value: token.value, type: token.numericType, line: token.line }
    } else if (token.type === 'string') {
      this.take()
      expression = { kind: 'literal', value: token.value, type: 'string', line: token.line }
    } else if (token.type === 'character') {
      this.take()
      expression = { kind: 'literal', value: { kind: 'char', value: token.value }, type: 'char', line: token.line }
    } else if (token.type === 'identifier') {
      this.take()
      if (token.value === 'std' && this.eat('::')) {
        const member = this.expectIdentifier()
        if (member.value !== 'endl') this.fail(`'std::${member.value}' is not supported.`, 'UnsupportedSyntax', member)
        expression = { kind: 'literal', value: ENDL, type: 'endl', line: token.line }
      } else if (token.value === 'true' || token.value === 'false') {
        expression = { kind: 'literal', value: token.value === 'true', type: 'bool', line: token.line }
      } else if (token.value === 'nullptr' || token.value === 'NULL') {
        expression = { kind: 'literal', value: null, type: 'nullptr', line: token.line }
      } else expression = { kind: 'identifier', name: token.value, line: token.line }
    } else if (this.eat('(')) {
      expression = this.parseExpression()
      this.expect(')')
    } else this.fail(`Expected an expression but found '${token.value}'.`, 'SyntaxError', token)

    while (true) {
      if (this.eat('(')) {
        const args = []
        if (!this.is(')')) {
          do { args.push(this.parseExpression()) } while (this.eat(','))
        }
        this.expect(')')
        if (expression.kind !== 'identifier') this.fail('Only named functions can be called.', 'UnsupportedSyntax', token)
        expression = { kind: 'call', name: expression.name, args, line: expression.line }
      } else if (this.eat('[')) {
        const index = this.parseExpression()
        this.expect(']')
        expression = { kind: 'index', object: expression, index, line: expression.line }
      } else if (this.is('.') || this.is('->')) {
        this.fail('Member access is not supported; structs, classes and pointers are outside this tracer subset.', 'UnsupportedSyntax')
      } else if (this.is('++') || this.is('--')) {
        const operator = this.take()
        if (!['identifier', 'index'].includes(expression.kind)) this.fail('Increment and decrement require a variable or array element.', 'SyntaxError', operator)
        expression = { kind: 'postfix', operator: operator.value, value: expression, line: operator.line }
      } else break
    }
    return expression
  }
  expectDeclaratorName() {
    if (this.is('*') || this.is('&')) this.fail('Pointers and references are not supported by this educational tracer.', 'UnsupportedSyntax')
    return this.expectIdentifier()
  }
}

class Environment {
  constructor(parent = null) {
    this.parent = parent
    this.values = new Map()
    this.types = new Map()
  }
  define(name, value, type, line = 1) {
    if (this.values.has(name)) throw new TraceIssue('RuntimeError', `Variable '${name}' is already declared in this scope.`, line)
    this.values.set(name, value)
    this.types.set(name, type)
  }
  find(name) {
    if (this.values.has(name)) return { env: this, name, value: this.values.get(name), type: this.types.get(name), constant: this.types.get(name)?.startsWith('const ') }
    return this.parent?.find(name) ?? null
  }
  assign(name, value, line) {
    const cell = this.find(name)
    if (!cell) throw new TraceIssue('RuntimeError', `Variable '${name}' is not declared.`, line)
    if (cell.constant) throw new TraceIssue('RuntimeError', `Cannot modify constant '${name}'.`, line)
    cell.env.values.set(name, cast(value, cell.type, line))
    return cell.env.values.get(name)
  }
  visible(stopAt) {
    const result = new Map()
    for (let env = this; env; env = env.parent) {
      for (const [name, value] of env.values) if (!result.has(name)) result.set(name, { value, type: env.types.get(name) })
      if (env === stopAt) break
    }
    return result
  }
}

function charValue(value) { return { kind: 'char', value: String(value).slice(0, 1) } }
function baseType(type) { return String(type ?? 'unknown').replace(/^const\s+/, '').replace(/\[\]$/, '') }
function stringValue(value) { return value?.kind === 'char' ? value.value : String(value) }
function numeric(value) {
  if (value?.kind === 'char') return value.value.charCodeAt(0)
  if (typeof value === 'boolean') return value ? 1 : 0
  if (value === null) return 0
  return Number(value)
}
function cast(value, type, line = 1) {
  if (type?.endsWith('[]')) {
    if (!Array.isArray(value)) throw new TraceIssue('RuntimeError', `Cannot assign a non-array value to '${type}'.`, line)
    return value
  }
  type = baseType(type)
  if (type === 'char') {
    if (value?.kind === 'char') return value
    if (typeof value === 'string' && value.length === 1) return charValue(value)
    if (typeof value === 'number' && Number.isFinite(value)) return charValue(String.fromCharCode(value))
    throw new TraceIssue('RuntimeError', 'A char value must be one character or a finite number.', line)
  }
  if (type === 'bool') {
    if (typeof value === 'boolean' || typeof value === 'number' || value?.kind === 'char') return Boolean(numeric(value))
    throw new TraceIssue('RuntimeError', 'A bool value must be numeric, boolean or char.', line)
  }
  if (type === 'int' || type === 'float' || type === 'double') {
    if (typeof value !== 'number' && typeof value !== 'boolean' && value?.kind !== 'char') {
      throw new TraceIssue('RuntimeError', `Cannot convert this value to ${type}.`, line)
    }
    const result = numeric(value)
    if (!Number.isFinite(result)) throw new TraceIssue('RuntimeError', `Cannot convert this value to ${type}.`, line)
    return type === 'int' ? Math.trunc(result) : result
  }
  if (type === 'string') {
    if (typeof value !== 'string') throw new TraceIssue('RuntimeError', 'A string value must be initialized with text.', line)
    return value
  }
  return value
}
function defaultValue(type) {
  type = baseType(type)
  if (type === 'char') return charValue('\0')
  if (type === 'string') return ''
  if (type === 'bool') return false
  if (type?.endsWith('[]')) return []
  return 0
}
function inferType(value) {
  if (Array.isArray(value)) {
    const itemType = value.length ? inferType(value[0]) : 'unknown'
    return itemType === 'unknown' ? 'unknown' : `${itemType}[]`
  }
  if (value?.kind === 'char') return 'char'
  if (typeof value === 'string') return 'string'
  if (typeof value === 'boolean') return 'bool'
  if (typeof value === 'number') return Number.isInteger(value) ? 'int' : 'double'
  return 'unknown'
}
function display(value, cpp = false) {
  if (value === ENDL) return '\n'
  if (value?.kind === 'char') return value.value
  if (typeof value === 'boolean') return cpp ? (value ? '1' : '0') : String(value)
  if (value === null) return cpp ? '0' : 'null'
  if (Array.isArray(value)) return `[${value.slice(0, LIMITS.maxItems).map((item) => display(item, cpp)).join(', ')}${value.length > LIMITS.maxItems ? ', …' : ''}]`
  return String(value)
}

class Runtime {
  constructor(program, inputs, language) {
    this.program = program
    this.language = language
    this.cpp = language === 'cpp'
    this.global = new Environment()
    this.frames = [{ id: 0, name: '<module>', env: this.global, currentEnv: this.global, args: [], line: 1 }]
    this.nextFrame = 0
    this.steps = []
    this.output = ''
    this.truncated = null
    this.input = inputs.flatMap((line) => String(line).trim().split(/\s+/).filter(Boolean))
    this.operations = 0
    this.objectIds = new WeakMap()
    this.nextObjectId = 0
    this.objectCount = 0
    this.exceptionStep = null
  }
  tick(line) {
    this.operations += 1
    if (this.operations > LIMITS.maxOperations) {
      this.truncated = 'Instruction limit reached'
      throw new StopRun()
    }
    if (this.frames.length > LIMITS.maxStackDepth) {
      this.truncated = 'Call depth limit reached'
      throw new StopRun()
    }
    this.lastLine = line
  }
  write(text, line) {
    const remaining = LIMITS.maxOutputChars - this.output.length
    this.output += String(text).slice(0, Math.max(0, remaining))
    if (String(text).length > remaining) {
      this.truncated = 'Output limit reached'
      throw new StopRun()
    }
    return String(text).length
  }
  serialized(value, heap, depth = 0, seen = new Set(), typeHint = '') {
    if (value === null) return { type: 'nullptr', v: 'nullptr' }
    if (value === ENDL) return { type: 'endl', v: 'endl' }
    if (value?.kind === 'char') return { type: 'char', v: JSON.stringify(value.value) }
    if (typeof value === 'string') return { type: 'string', v: JSON.stringify(value.slice(0, 200)) }
    if (typeof value === 'number' || typeof value === 'boolean') return { type: baseType(typeHint) === 'unknown' ? typeof value : baseType(typeHint), v: String(value) }
    if (!Array.isArray(value)) return { type: 'object', v: '[unavailable]' }
    let ref = this.objectIds.get(value)
    if (!ref) {
      if (this.objectCount >= LIMITS.maxHeapObjects) return { type: 'Array', v: '<object limit>' }
      ref = String(++this.nextObjectId)
      this.objectIds.set(value, ref)
      this.objectCount += 1
    }
    if (seen.has(value)) return { type: 'Array', ref }
    if (!heap[ref]) {
      const nextSeen = new Set(seen).add(value)
      heap[ref] = {
        type: 'array',
        kind: 'sequence',
        items: value.slice(0, LIMITS.maxItems).map((item, index) => [String(index), this.serialized(item, heap, depth + 1, nextSeen, typeHint.replace(/\[\]$/, ''))]),
        more: Math.max(0, value.length - LIMITS.maxItems),
      }
    }
    return { type: 'Array', ref }
  }
  snapshot(line, event = 'line', activeEnv = this.global) {
    const heap = {}
    const frames = this.frames.map((frame, index) => {
      const locals = {}
      const vars = frame.currentEnv.visible(frame.env)
      for (const [name, entry] of vars) locals[name] = this.serialized(entry.value, heap, 0, new Set(), entry.type)
      return {
        id: frame.id,
        name: frame.name,
        line: index === this.frames.length - 1 ? line : frame.line,
        args: frame.args,
        locals,
      }
    })
    const current = this.frames[this.frames.length - 1]
    current.line = line
    current.currentEnv = activeEnv
    return { line, event, frames, heap, outputLength: this.output.length }
  }
  record(line, env) {
    if (this.steps.length >= LIMITS.maxSteps) {
      this.truncated = 'Step limit reached'
      throw new StopRun()
    }
    const current = this.frames[this.frames.length - 1]
    current.line = line
    current.currentEnv = env
    this.steps.push(this.snapshot(line, 'line', env))
  }
  run() {
    try {
      for (const statement of this.program.statements) this.execute(statement, this.global)
      if (this.program.functions.has('main')) this.callFunction('main', [], this.program.functions.get('main').line)
      const line = this.lastLine ?? 1
      if (this.steps.length < LIMITS.maxSteps) {
        this.steps.push(this.finalSnapshot ?? this.snapshot(line, 'return', this.frames[0].currentEnv))
      }
    } catch (error) {
      if (!(error instanceof StopRun)) {
        const issue = error instanceof TraceIssue
          ? error
          : error instanceof Flow
            ? new TraceIssue('RuntimeError', `'${error.kind}' is not inside a loop or function.`, this.lastLine ?? 1)
            : new TraceIssue('RuntimeError', String(error?.message ?? error).slice(0, 300), this.lastLine ?? 1)
        const line = issue.line || this.lastLine || 1
        this.error = { type: issue.type, message: issue.message, line }
        if (this.steps.length < LIMITS.maxSteps) {
          const step = this.exceptionStep ?? this.snapshot(line, 'exception', this.frames[this.frames.length - 1].currentEnv)
          step.exception = issue.type
          this.steps.push(step)
        }
      }
    }
    return { steps: this.steps, output: this.output, error: this.error ?? null, truncated: this.truncated }
  }
  execute(statement, env) {
    if (!statement || statement.kind === 'empty' || statement.kind === 'block' || statement.kind === 'using') {
      if (statement?.kind === 'block') {
        const block = new Environment(env)
        for (const child of statement.body) this.execute(child, block)
      }
      return
    }
    this.tick(statement.line)
    this.record(statement.line, env)
    switch (statement.kind) {
      case 'declaration':
        this.executeDeclaration(statement, env)
        return
      case 'expression':
        this.evaluate(statement.expression, env)
        return
      case 'output': {
        const values = statement.values.map((expression) => this.evaluate(expression, env))
        if (values.some(Array.isArray)) {
          throw new TraceIssue('UnsupportedSyntax', 'Print array elements individually; streaming an array directly is not supported.', statement.line)
        }
        this.write(values.map((value) => display(value, true)).join(''), statement.line)
        return
      }
      case 'input':
        for (const target of statement.targets) {
          const cell = this.lvalue(target, env)
          cell.set(this.readInput(cell.type, statement.line))
        }
        return
      case 'if':
        this.execute(this.evaluate(statement.condition, env) ? statement.consequent : statement.alternate, env)
        return
      case 'while':
        while (true) {
          this.record(statement.line, env)
          this.tick(statement.line)
          if (!this.evaluate(statement.condition, env)) break
          try { this.execute(statement.body, env) } catch (flow) {
            if (flow instanceof Flow && flow.kind === 'break') break
            if (!(flow instanceof Flow && flow.kind === 'continue')) throw flow
          }
        }
        return
      case 'for':
        this.executeFor(statement, env)
        return
      case 'return':
        throw new Flow('return', statement.value ? this.evaluate(statement.value, env) : undefined)
      case 'break':
        throw new Flow('break')
      case 'continue':
        throw new Flow('continue')
      default:
        throw new TraceIssue('UnsupportedSyntax', `Statement '${statement.kind}' is not supported.`, statement.line)
    }
  }
  executeFor(statement, env) {
    const loopEnv = new Environment(env)
    if (statement.initializer) this.execute(statement.initializer, loopEnv)
    while (true) {
      this.record(statement.line, loopEnv)
      this.tick(statement.line)
      if (statement.condition && !this.evaluate(statement.condition, loopEnv)) break
      let continued = false
      try { this.execute(statement.body, loopEnv) } catch (flow) {
        if (!(flow instanceof Flow)) throw flow
        if (flow.kind === 'break') break
        if (flow.kind === 'return') throw flow
        continued = flow.kind === 'continue'
      }
      if (statement.update) this.evaluate(statement.update, loopEnv)
      if (continued) continue
    }
  }
  executeDeclaration(statement, env) {
    for (const declaration of statement.declarations) {
      this.tick(declaration.line)
      let declaredType = declaration.type
      if (baseType(declaredType) === 'void') throw new TraceIssue('SyntaxError', 'Variables cannot have type void.', declaration.line)
      if (baseType(declaredType) === 'auto' && !declaration.initialized) {
        throw new TraceIssue('SyntaxError', 'An auto variable needs an initializer.', declaration.line)
      }
      const length = declaration.array && declaration.length
        ? Math.trunc(numeric(this.evaluate(declaration.length, env)))
        : null
      let value = declaration.initialized ? this.evaluate(declaration.initializer, env) : defaultValue(declaration.type)
      if (baseType(declaredType) === 'auto') {
        const inferred = inferType(value)
        if (inferred === 'unknown') throw new TraceIssue('UnsupportedSyntax', 'The type of this auto initializer cannot be inferred.', declaration.line)
        declaredType = declaredType.startsWith('const ') ? `const ${inferred}` : inferred
      }
      if (declaration.array) {
        if (declaration.length === null && !declaration.initialized) {
          throw new TraceIssue('SyntaxError', 'An array needs a size or an initializer.', declaration.line)
        }
        if (length !== null && (length < 1 || length > LIMITS.maxItems)) {
          throw new TraceIssue('RuntimeError', `Array size must be between 1 and ${LIMITS.maxItems}.`, declaration.line)
        }
        if (!Array.isArray(value)) value = []
        if (length !== null && value.length > length) {
          throw new TraceIssue('RuntimeError', 'Array initializer has more values than the declared size.', declaration.line)
        }
        while (length !== null && value.length < length) value.push(defaultValue(baseType(declaredType)))
        value = value.map((item) => cast(item, baseType(declaredType), declaration.line))
      } else if (declaration.initialized) value = cast(value, declaredType, declaration.line)
      env.define(declaration.name, value, declaredType, declaration.line)
    }
  }
  evaluate(expression, env) {
    if (!expression) return undefined
    this.tick(expression.line)
    switch (expression.kind) {
      case 'literal': return expression.value
      case 'identifier': {
        if (expression.name === 'endl' && this.cpp) return ENDL
        const cell = env.find(expression.name)
        if (!cell) throw new TraceIssue('RuntimeError', `Name '${expression.name}' is not declared.`, expression.line)
        return cell.value
      }
      case 'arrayLiteral':
        return expression.values.map((item) => this.evaluate(item, env))
      case 'index': {
        const object = this.evaluate(expression.object, env)
        const index = Math.trunc(numeric(this.evaluate(expression.index, env)))
        if (!Array.isArray(object) || index < 0 || index >= object.length) {
          throw new TraceIssue('RuntimeError', 'Array index is outside the declared array bounds.', expression.line)
        }
        return object[index]
      }
      case 'unary': return this.evaluateUnary(expression, env)
      case 'postfix': {
        const cell = this.lvalue(expression.value, env)
        const old = cell.get()
        cell.set(numeric(old) + (expression.operator === '++' ? 1 : -1))
        return old
      }
      case 'assignment': {
        const cell = this.lvalue(expression.left, env)
        const right = this.evaluate(expression.right, env)
        const value = expression.operator === '=' ? right : this.binary(expression.operator[0], cell.get(), right, expression, env)
        return cell.set(value)
      }
      case 'binary': return this.evaluateBinary(expression, env)
      case 'call': return this.call(expression, env)
      default: throw new TraceIssue('UnsupportedSyntax', `Expression '${expression.kind}' is not supported.`, expression.line)
    }
  }
  evaluateUnary(expression, env) {
    const op = expression.operator
    if (op === '&') return this.lvalue(expression.value, env)
    if (op === '++' || op === '--') {
      const cell = this.lvalue(expression.value, env)
      const value = numeric(cell.get()) + (op === '++' ? 1 : -1)
      return cell.set(value)
    }
    const value = this.evaluate(expression.value, env)
    if (op === '!') return !value
    if (op === '+') return numeric(value)
    if (op === '-') return -numeric(value)
    return value
  }
  evaluateBinary(expression, env) {
    const left = this.evaluate(expression.left, env)
    if (expression.operator === '&&') return left ? this.evaluate(expression.right, env) : left
    if (expression.operator === '||') return left ? left : this.evaluate(expression.right, env)
    const right = this.evaluate(expression.right, env)
    return this.binary(expression.operator, left, right, expression, env)
  }
  binary(operator, left, right, expression, env) {
    switch (operator) {
      case '+':
        return typeof left === 'string' || typeof right === 'string'
          ? stringValue(left) + stringValue(right)
          : numeric(left) + numeric(right)
      case '-': return numeric(left) - numeric(right)
      case '*': return numeric(left) * numeric(right)
      case '/': {
        if (!numeric(right)) throw new TraceIssue('RuntimeError', 'Division by zero.', expression.line)
        const result = numeric(left) / numeric(right)
        return baseType(this.expressionType(expression.left, env)) === 'int' && baseType(this.expressionType(expression.right, env)) === 'int'
          ? Math.trunc(result) : result
      }
      case '%':
        if (!numeric(right)) throw new TraceIssue('RuntimeError', 'Remainder by zero.', expression.line)
        return numeric(left) % numeric(right)
      case '==': return left?.kind === 'char' || right?.kind === 'char' ? numeric(left) === numeric(right) : left === right
      case '!=': return left?.kind === 'char' || right?.kind === 'char' ? numeric(left) !== numeric(right) : left !== right
      case '<': return left?.kind === 'char' || right?.kind === 'char' ? numeric(left) < numeric(right) : left < right
      case '<=': return left?.kind === 'char' || right?.kind === 'char' ? numeric(left) <= numeric(right) : left <= right
      case '>': return left?.kind === 'char' || right?.kind === 'char' ? numeric(left) > numeric(right) : left > right
      case '>=': return left?.kind === 'char' || right?.kind === 'char' ? numeric(left) >= numeric(right) : left >= right
      case '<<': return numeric(left) << numeric(right)
      case '>>': return numeric(left) >> numeric(right)
      default: throw new TraceIssue('UnsupportedSyntax', `Operator '${operator}' is not supported.`, expression.line)
    }
  }
  expressionType(expression, env) {
    if (!expression) return 'void'
    if (expression.kind === 'literal') return expression.type
    if (expression.kind === 'identifier') return env.find(expression.name)?.type ?? 'unknown'
    if (expression.kind === 'index') return this.expressionType(expression.object, env).replace(/\[\]$/, '')
    if (expression.kind === 'assignment') return this.expressionType(expression.left, env)
    if (expression.kind === 'call') {
      if (expression.name === 'printf' || expression.name === 'scanf') return 'int'
      return this.program.functions.get(expression.name)?.type ?? 'unknown'
    }
    if (expression.kind === 'unary' || expression.kind === 'postfix') return this.expressionType(expression.value, env)
    if (expression.kind === 'binary') {
      if (['==', '!=', '<', '<=', '>', '>=', '&&', '||'].includes(expression.operator)) return 'bool'
      const left = this.expressionType(expression.left, env)
      const right = this.expressionType(expression.right, env)
      return left === 'double' || right === 'double' || left === 'float' || right === 'float' ? 'double' : 'int'
    }
    return 'unknown'
  }
  lvalue(expression, env) {
    if (expression.kind === 'identifier') {
      const cell = env.find(expression.name)
      if (!cell) throw new TraceIssue('RuntimeError', `Variable '${expression.name}' is not declared.`, expression.line)
      return { type: cell.type, get: () => cell.env.values.get(cell.name), set: (value) => cell.env.assign(cell.name, value, expression.line) }
    }
    if (expression.kind === 'index') {
      const array = this.evaluate(expression.object, env)
      const index = Math.trunc(numeric(this.evaluate(expression.index, env)))
      if (!Array.isArray(array) || index < 0 || index >= array.length) {
        throw new TraceIssue('RuntimeError', 'Array index is outside the declared array bounds.', expression.line)
      }
      const type = this.expressionType(expression.object, env).replace(/\[\]$/, '')
      return {
        type,
        get: () => array[index],
        set: (value) => {
          if (type.startsWith('const ')) throw new TraceIssue('RuntimeError', 'Cannot modify an element of a constant array.', expression.line)
          array[index] = cast(value, type, expression.line)
          return array[index]
        },
      }
    }
    throw new TraceIssue('RuntimeError', 'This expression is not an assignable variable.', expression.line)
  }
  call(expression, env) {
    const args = expression.args.map((item) => this.evaluate(item, env))
    if (expression.name === 'printf') return this.printf(args, expression.line)
    if (expression.name === 'scanf') return this.scanf(args, expression.line)
    return this.callFunction(expression.name, args, expression.line)
  }
  callFunction(name, args, line) {
    const fn = this.program.functions.get(name)
    if (!fn) throw new TraceIssue('RuntimeError', `Function '${name}' is not defined.`, line)
    if (this.frames.length >= LIMITS.maxStackDepth) {
      this.truncated = 'Call depth limit reached'
      throw new StopRun()
    }
    if (args.length !== fn.params.length) {
      throw new TraceIssue('RuntimeError', `Function '${name}' expects ${fn.params.length} argument(s), received ${args.length}.`, line)
    }
    const env = new Environment(this.global)
    fn.params.forEach((parameter, index) => env.define(parameter.name, cast(args[index], parameter.type, parameter.line), parameter.type, parameter.line))
    const frame = { id: ++this.nextFrame, name, env, currentEnv: env, args: fn.params.map((param) => param.name), line }
    this.frames.push(frame)
    let value
    try {
      try {
        this.execute(fn.body, env)
      } catch (flow) {
        if (flow instanceof Flow && flow.kind === 'return') value = flow.value
        else throw flow
      }
      if (value === undefined && baseType(fn.type) === 'int' && name === 'main') value = 0
      if (value === undefined && baseType(fn.type) !== 'void') {
        throw new TraceIssue('RuntimeError', `Function '${name}' ended without returning a value.`, this.lastLine ?? line)
      }
      if (baseType(fn.type) === 'void' && value !== undefined) {
        throw new TraceIssue('RuntimeError', `Void function '${name}' cannot return a value.`, this.lastLine ?? line)
      }
      const result = cast(value, fn.type, this.lastLine ?? line)
      if (name === 'main') {
        this.finalSnapshot = { ...this.snapshot(this.lastLine ?? line, 'return', frame.currentEnv), programEnded: true }
      }
      return result
    } catch (error) {
      if (error instanceof StopRun) throw error
      const issue = error instanceof TraceIssue
        ? error
        : error instanceof Flow
          ? new TraceIssue('RuntimeError', `'${error.kind}' is not inside a loop or function.`, this.lastLine ?? line)
          : new TraceIssue('RuntimeError', String(error?.message ?? error).slice(0, 300), this.lastLine ?? line)
      if (!this.exceptionStep) {
        this.exceptionStep = this.snapshot(issue.line || line, 'exception', frame.currentEnv)
        this.exceptionStep.exception = issue.type
      }
      throw issue
    } finally {
      this.frames.pop()
    }
  }
  printf(args, line) {
    if (typeof args[0] !== 'string') throw new TraceIssue('RuntimeError', 'printf expects a string format as its first argument.', line)
    const formatPattern = /%%|%(?:\.\d+)?[difFcs]/g
    if (args[0].replace(formatPattern, '').includes('%')) {
      throw new TraceIssue('UnsupportedSyntax', 'printf supports basic %d, %f, %s, %c and %% formats; width and other conversions are not supported.', line)
    }
    let argument = 1
    const formatted = args[0].replace(formatPattern, (specifier) => {
      if (specifier === '%%') return '%'
      if (argument >= args.length) throw new TraceIssue('RuntimeError', 'printf is missing a value for a format specifier.', line)
      const value = args[argument++]
      const conversion = specifier.at(-1)
      if (conversion === 's') {
        if (typeof value !== 'string') throw new TraceIssue('RuntimeError', 'printf %s requires a string value.', line)
        return value
      }
      if (conversion === 'c') {
        if (value?.kind !== 'char' && typeof value !== 'number') throw new TraceIssue('RuntimeError', 'printf %c requires a character or integer value.', line)
        return value?.kind === 'char' ? value.value : String.fromCharCode(numeric(value))
      }
      if (typeof value === 'string' || Array.isArray(value)) {
        throw new TraceIssue('RuntimeError', `printf %${conversion} requires a numeric value.`, line)
      }
      if ('fFeEgG'.includes(conversion)) {
        const precision = /\.(\d+)/.exec(specifier)?.[1]
        return precision ? numeric(value).toFixed(Number(precision)) : numeric(value).toFixed(6)
      }
      return String(Math.trunc(numeric(value)))
    })
    return this.write(formatted, line)
  }
  scanf(args, line) {
    if (typeof args[0] !== 'string') throw new TraceIssue('RuntimeError', 'scanf expects a string format as its first argument.', line)
    const formatPattern = /%%|%(?:hh|h|ll|l|L)?[difFcs]/g
    if (args[0].replace(formatPattern, '').includes('%')) {
      throw new TraceIssue('UnsupportedSyntax', 'scanf supports basic integer, floating-point, character and string conversions only.', line)
    }
    let argument = 1
    let count = 0
    const specs = args[0].match(formatPattern) ?? []
    for (const specifier of specs) {
      if (specifier === '%%') continue
      if (argument >= args.length) throw new TraceIssue('RuntimeError', 'scanf is missing a variable address.', line)
      const target = args[argument++]
      if (!target || typeof target.set !== 'function') throw new TraceIssue('RuntimeError', 'scanf values must use a variable address such as &score.', line)
      const conversion = specifier.at(-1)
      const targetType = baseType(target.type)
      const compatible = conversion === 's' ? targetType === 'string'
        : conversion === 'c' ? targetType === 'char'
          : conversion === 'f' || conversion === 'F' ? ['float', 'double'].includes(targetType)
            : targetType === 'int'
      if (!compatible) throw new TraceIssue('RuntimeError', `scanf %${conversion} does not match the type of its target.`, line)
      const value = this.readInput(conversion === 's' ? 'string' : conversion === 'c' ? 'char' : 'double', line)
      target.set(value)
      count += 1
    }
    return count
  }
  readInput(type, line) {
    if (!this.input.length) throw new TraceIssue('RuntimeError', 'No more input values. Add values in the Program input box.', line)
    const token = this.input.shift()
    type = baseType(type)
    if (type === 'string') return token
    if (type === 'char') return charValue(token[0] ?? '\0')
    if (type === 'bool') return token === '1' || token.toLowerCase() === 'true'
    const value = type === 'int' ? Number.parseInt(token, 10) : Number.parseFloat(token)
    if (!Number.isFinite(value)) throw new TraceIssue('RuntimeError', `Input '${token}' is not a valid ${type}.`, line)
    return cast(value, type, line)
  }
}

class Flow {
  constructor(kind, value) { this.kind = kind; this.value = value }
}

export function runCFamilyTrace(source, inputs = [], language = 'c') {
  if (!['c', 'cpp'].includes(language)) throw new Error(`Unsupported language: ${language}`)
  if (source.length > LIMITS.maxCodeChars) throw new Error('Code is too long (20,000 characters maximum).')
  if (inputs.join('\n').length > 5000) throw new Error('Program input is too long (5,000 characters maximum).')
  try {
    const cleanSource = prepareSource(source, language)
    const program = new Parser(tokenize(cleanSource), language).parseProgram()
    return new Runtime(program, inputs, language).run()
  } catch (error) {
    if (error instanceof TraceIssue) {
      return { steps: [], output: '', error: { type: error.type, message: error.message, line: error.line }, truncated: null }
    }
    throw error
  }
}
