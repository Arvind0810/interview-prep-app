// Go · Level 6 — Expert: production services. Schema: see src/data/practice/index.js.
const level = {
  id: "expert",
  title: "Expert: production services",
  summary: "Layered REST services, graceful shutdown, middleware and observability, and an idempotent payments capstone.",
  lessons: [
    // ───────────────────────────────────────────────────────────── rest-service
    {
      id: "rest-service",
      title: "A layered REST service",
      summary: "Handler → service → repository with Go 1.22 routing, strict JSON input, consistent errors, and how it maps to Fiber + PostgreSQL.",
      minutes: 60,
      theory: [
        { type: "p", text: "Production Go services keep three layers with one-way dependencies: the handler speaks HTTP (decode, validate shape, map errors to status codes), the service holds business rules and knows nothing about HTTP, and the repository hides storage behind an interface. The service depends on the interface, so tests swap Postgres for an in-memory fake, and the HTTP framework can change without touching business logic." },
        { type: "code", label: "the shape", code: `// domain + port (owned by the service package)
type Customer struct {
	ID    int64  \`json:"id"\`
	Name  string \`json:"name"\`
	Email string \`json:"email"\`
}

var (
	ErrNotFound   = errors.New("not found")
	ErrEmailTaken = errors.New("email already registered")
)

type CustomerRepo interface {
	Create(ctx context.Context, c Customer) (Customer, error)
	Get(ctx context.Context, id int64) (Customer, error)
}

type Service struct{ repo CustomerRepo }   // business rules
type Handler struct{ svc *Service }        // HTTP only` },
        { type: "tip", text: "\"Accept interfaces, return structs\": define the repository interface where it is used (the service), keep it small, and let concrete types satisfy it implicitly. A 20-method `Repository` interface is a smell; split it by use case." },
        { type: "h", text: "Routing with the Go 1.22 ServeMux" },
        { type: "p", text: "Since Go 1.22 the standard mux matches methods and wildcards: `mux.HandleFunc(\"GET /customers/{id}\", h.get)`, read with `r.PathValue(\"id\")`. It answers 405 with an `Allow` header for a wrong method, `{path...}` matches the rest of the path, and `/{$}` matches only the exact path. For many services this removes the need for a router dependency." },
        { type: "h", text: "Strict JSON input and consistent errors" },
        { type: "list", items: [
          "Cap the body: `r.Body = http.MaxBytesReader(w, r.Body, 1<<20)`.",
          "`dec.DisallowUnknownFields()` turns typos like `emial` into a 400 instead of a silently empty field.",
          "Separate malformed (400: not JSON, wrong types) from invalid (422: well-formed but breaks a rule), and return all field errors at once.",
          "One error envelope everywhere, e.g. `{\"error\":{\"code\":\"not_found\",\"message\":\"...\"}}`: clients switch on `code`, humans read `message`.",
          "Map domain errors to status codes in one function with `errors.Is`, and never leak internal error text (SQL, hostnames) in 500 responses: log it with the request ID instead.",
        ] },
        { type: "h", text: "The same design on Fiber + PostgreSQL" },
        { type: "p", text: "Only the outer layers change. Fiber handlers return errors and a central `ErrorHandler` maps them, which is the same idea as the single mapping function. The repository becomes a pgx (or GORM) implementation of the same interface. These blocks are illustrative and are not run here." },
        { type: "code", label: "Fiber transport (not run)", code: `app := fiber.New(fiber.Config{ErrorHandler: func(c *fiber.Ctx, err error) error {
	status, code := http.StatusInternalServerError, "internal"
	switch {
	case errors.Is(err, ErrNotFound):
		status, code = http.StatusNotFound, "not_found"
	case errors.Is(err, ErrEmailTaken):
		status, code = http.StatusConflict, "conflict"
	}
	return c.Status(status).JSON(fiber.Map{"error": fiber.Map{"code": code}})
}})

app.Get("/customers/:id", func(c *fiber.Ctx) error {
	id, err := c.ParamsInt("id")
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "invalid id")
	}
	cust, err := svc.Get(c.UserContext(), int64(id))
	if err != nil {
		return err // the ErrorHandler maps it
	}
	return c.JSON(cust)
})` },
        { type: "code", label: "pgx repository (not run)", code: `type pgRepo struct{ pool *pgxpool.Pool }

func (r *pgRepo) Get(ctx context.Context, id int64) (Customer, error) {
	var c Customer
	err := r.pool.QueryRow(ctx,
		\`SELECT id, name, email FROM customers WHERE id = $1\`, id, // always parameterised
	).Scan(&c.ID, &c.Name, &c.Email)
	if errors.Is(err, pgx.ErrNoRows) {
		return Customer{}, fmt.Errorf("customer %d: %w", id, ErrNotFound)
	}
	return c, err
}

func (r *pgRepo) Create(ctx context.Context, c Customer) (Customer, error) {
	err := r.pool.QueryRow(ctx,
		\`INSERT INTO customers (name, email) VALUES ($1, $2) RETURNING id\`, c.Name, c.Email,
	).Scan(&c.ID)
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == "23505" { // unique_violation
		return Customer{}, ErrEmailTaken
	}
	return c, err
}
// GORM: db.WithContext(ctx).First(&c, id) and errors.Is(err, gorm.ErrRecordNotFound).` },
        { type: "warn", text: "Enforce uniqueness in the database (a UNIQUE index) and translate the violation, rather than \"SELECT then INSERT\" in the service: two concurrent requests both pass the SELECT. The in-memory repo in the challenges does the check under its mutex for the same reason." },
      ],
      example: {
        title: "Customers API exercised with httptest",
        code: `package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"sync"
)

type Customer struct {
	ID    int64  \`json:"id"\`
	Name  string \`json:"name"\`
	Email string \`json:"email"\`
}

var ErrNotFound = errors.New("not found")

// CustomerRepo is the storage port. Postgres and in-memory implementations both satisfy it.
type CustomerRepo interface {
	Create(ctx context.Context, c Customer) (Customer, error)
	Get(ctx context.Context, id int64) (Customer, error)
}

type memRepo struct {
	mu     sync.Mutex
	nextID int64
	rows   map[int64]Customer
}

func newMemRepo() *memRepo { return &memRepo{rows: make(map[int64]Customer)} }

func (r *memRepo) Create(_ context.Context, c Customer) (Customer, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.nextID++
	c.ID = r.nextID
	r.rows[c.ID] = c
	return c, nil
}

func (r *memRepo) Get(_ context.Context, id int64) (Customer, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	c, ok := r.rows[id]
	if !ok {
		return Customer{}, fmt.Errorf("customer %d: %w", id, ErrNotFound)
	}
	return c, nil
}

// Service holds business rules; it knows nothing about HTTP.
type Service struct{ repo CustomerRepo }

func (s *Service) Register(ctx context.Context, name, email string) (Customer, error) {
	return s.repo.Create(ctx, Customer{
		Name:  strings.TrimSpace(name),
		Email: strings.ToLower(strings.TrimSpace(email)),
	})
}

func (s *Service) Get(ctx context.Context, id int64) (Customer, error) { return s.repo.Get(ctx, id) }

// Handler speaks HTTP only.
type Handler struct{ svc *Service }

func (h *Handler) Routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /customers", h.create)
	mux.HandleFunc("GET /customers/{id}", h.get)
	return mux
}

func (h *Handler) create(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Name  string \`json:"name"\`
		Email string \`json:"email"\`
	}
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		writeError(w, http.StatusBadRequest, "invalid_json", "body must be a JSON object")
		return
	}
	c, err := h.svc.Register(r.Context(), in.Name, in.Email)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "internal", "internal error")
		return
	}
	w.Header().Set("Location", "/customers/"+strconv.FormatInt(c.ID, 10))
	writeJSON(w, http.StatusCreated, c)
}

func (h *Handler) get(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid_id", "id must be an integer")
		return
	}
	c, err := h.svc.Get(r.Context(), id)
	switch {
	case errors.Is(err, ErrNotFound):
		writeError(w, http.StatusNotFound, "not_found", "customer not found")
	case err != nil:
		writeError(w, http.StatusInternalServerError, "internal", "internal error")
	default:
		writeJSON(w, http.StatusOK, c)
	}
}

type apiError struct {
	Code    string \`json:"code"\`
	Message string \`json:"message"\`
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, status int, code, msg string) {
	writeJSON(w, status, map[string]apiError{"error": {Code: code, Message: msg}})
}

func main() {
	api := (&Handler{svc: &Service{repo: newMemRepo()}}).Routes()

	do := func(method, path, body string) {
		rec := httptest.NewRecorder()
		api.ServeHTTP(rec, httptest.NewRequest(method, path, strings.NewReader(body)))
		fmt.Printf("%s %s -> %d %s", method, path, rec.Code, rec.Body.String())
	}
	do("POST", "/customers", \`{"name":" Asha ","email":"ASHA@Example.com"}\`)
	do("GET", "/customers/1", "")
	do("GET", "/customers/42", "")
	do("GET", "/customers/abc", "")
	do("DELETE", "/customers/1", "")
}`,
        output: `POST /customers -> 201 {"id":1,"name":"Asha","email":"asha@example.com"}
GET /customers/1 -> 200 {"id":1,"name":"Asha","email":"asha@example.com"}
GET /customers/42 -> 404 {"error":{"code":"not_found","message":"customer not found"}}
GET /customers/abc -> 400 {"error":{"code":"invalid_id","message":"id must be an integer"}}
DELETE /customers/1 -> 405 Method Not Allowed`,
        notes: [
          "`httptest.NewRecorder` runs the full handler stack in-process: no port, no network, fully deterministic. It is how you should test handlers.",
          "The 405 comes from the Go 1.22 mux itself, because a pattern exists for the path but not for DELETE.",
          "Swap `newMemRepo()` for a pgx-backed repo and nothing else in the file changes: that is the point of the interface.",
        ],
      },
      challenges: [
        {
          id: "get-by-id",
          title: "GET by id with proper errors",
          task: "Implement `getCustomer` for `GET /customers/{id}`: a non-integer or non-positive id answers 400 `invalid_id`; a missing customer 404 `not_found`; any other repository error 500 `internal` without leaking its text; otherwise 200 with the customer JSON.",
          check: "test",
          starter: `package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"sync"
)

type Customer struct {
	ID    int64  \`json:"id"\`
	Name  string \`json:"name"\`
	Email string \`json:"email"\`
}

var ErrNotFound = errors.New("not found")

type CustomerRepo interface {
	Get(ctx context.Context, id int64) (Customer, error)
}

type memRepo struct {
	mu   sync.Mutex
	rows map[int64]Customer
}

func (r *memRepo) Get(_ context.Context, id int64) (Customer, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	c, ok := r.rows[id]
	if !ok {
		return Customer{}, fmt.Errorf("customer %d: %w", id, ErrNotFound)
	}
	return c, nil
}

type Handler struct{ repo CustomerRepo }

func (h *Handler) Routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /customers/{id}", h.getCustomer)
	return mux
}

func (h *Handler) getCustomer(w http.ResponseWriter, r *http.Request) {
	// TODO: parse r.PathValue("id"), call h.repo.Get, map errors.
	writeError(w, http.StatusNotImplemented, "todo", "not implemented")
}

type apiError struct {
	Code    string \`json:"code"\`
	Message string \`json:"message"\`
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, status int, code, msg string) {
	writeJSON(w, status, map[string]apiError{"error": {Code: code, Message: msg}})
}

func main() {
	h := &Handler{repo: &memRepo{rows: map[int64]Customer{1: {ID: 1, Name: "Asha", Email: "asha@example.com"}}}}
	_ = h.Routes()
}`,
          tests: `package main

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

type failingRepo struct{}

func (failingRepo) Get(context.Context, int64) (Customer, error) {
	return Customer{}, errors.New("dial tcp 10.0.0.5:5432: connection refused")
}

func call(t *testing.T, h http.Handler, path string) (int, map[string]any, string) {
	t.Helper()
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, path, nil))
	var body map[string]any
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("GET %s: body is not JSON: %q", path, rec.Body.String())
	}
	return rec.Code, body, rec.Body.String()
}

func errCode(body map[string]any) string {
	e, _ := body["error"].(map[string]any)
	code, _ := e["code"].(string)
	return code
}

func TestGetCustomer(t *testing.T) {
	h := (&Handler{repo: &memRepo{rows: map[int64]Customer{7: {ID: 7, Name: "Ravi", Email: "ravi@example.com"}}}}).Routes()

	status, body, _ := call(t, h, "/customers/7")
	if status != http.StatusOK || body["name"] != "Ravi" || body["id"] != float64(7) {
		t.Fatalf("GET /customers/7 = %d %v", status, body)
	}

	cases := map[string]struct {
		status int
		code   string
	}{
		"/customers/8":   {http.StatusNotFound, "not_found"},
		"/customers/abc": {http.StatusBadRequest, "invalid_id"},
		"/customers/0":   {http.StatusBadRequest, "invalid_id"},
		"/customers/-3":  {http.StatusBadRequest, "invalid_id"},
	}
	for path, want := range cases {
		status, body, _ := call(t, h, path)
		if status != want.status || errCode(body) != want.code {
			t.Errorf("GET %s = %d %q, want %d %q", path, status, errCode(body), want.status, want.code)
		}
	}
}

func TestInternalErrorsDoNotLeak(t *testing.T) {
	h := (&Handler{repo: failingRepo{}}).Routes()
	status, body, raw := call(t, h, "/customers/1")
	if status != http.StatusInternalServerError || errCode(body) != "internal" {
		t.Fatalf("got %d %q, want 500 internal", status, errCode(body))
	}
	if strings.Contains(raw, "10.0.0.5") || strings.Contains(raw, "refused") {
		t.Fatalf("500 response leaks internal details: %s", raw)
	}
}`,
          hints: [
            "`id, err := strconv.ParseInt(r.PathValue(\"id\"), 10, 64)`; treat `err != nil || id <= 0` as `invalid_id`.",
            "Use `errors.Is(err, ErrNotFound)`, not `==`: the repo wraps the sentinel with `%w`.",
            "A `switch { case errors.Is(...): ... case err != nil: ... default: ... }` keeps the mapping flat. For the 500 write a fixed message like \"internal error\".",
          ],
          solution: `package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strconv"
	"sync"
)

type Customer struct {
	ID    int64  \`json:"id"\`
	Name  string \`json:"name"\`
	Email string \`json:"email"\`
}

var ErrNotFound = errors.New("not found")

type CustomerRepo interface {
	Get(ctx context.Context, id int64) (Customer, error)
}

type memRepo struct {
	mu   sync.Mutex
	rows map[int64]Customer
}

func (r *memRepo) Get(_ context.Context, id int64) (Customer, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	c, ok := r.rows[id]
	if !ok {
		return Customer{}, fmt.Errorf("customer %d: %w", id, ErrNotFound)
	}
	return c, nil
}

type Handler struct{ repo CustomerRepo }

func (h *Handler) Routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /customers/{id}", h.getCustomer)
	return mux
}

func (h *Handler) getCustomer(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || id <= 0 {
		writeError(w, http.StatusBadRequest, "invalid_id", "id must be a positive integer")
		return
	}
	c, err := h.repo.Get(r.Context(), id)
	switch {
	case errors.Is(err, ErrNotFound):
		writeError(w, http.StatusNotFound, "not_found", "customer not found")
	case err != nil:
		// Log err with the request ID here; never send it to the client.
		writeError(w, http.StatusInternalServerError, "internal", "internal error")
	default:
		writeJSON(w, http.StatusOK, c)
	}
}

type apiError struct {
	Code    string \`json:"code"\`
	Message string \`json:"message"\`
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, status int, code, msg string) {
	writeJSON(w, status, map[string]apiError{"error": {Code: code, Message: msg}})
}

func main() {
	h := &Handler{repo: &memRepo{rows: map[int64]Customer{1: {ID: 1, Name: "Asha", Email: "asha@example.com"}}}}
	_ = h.Routes()
}`,
          explain: "The handler's whole job is translation: path text → typed id, domain error → status + stable code. Because it depends on the one-method `CustomerRepo` interface, the test injects a failing fake in three lines to prove that a database outage produces a clean 500 without leaking hostnames, something hard to test against a real Postgres.",
        },
        {
          id: "validate-create",
          title: "Strict decoding and field validation",
          task: "Implement `create` for `POST /customers`. Malformed JSON, unknown fields or trailing data → 400 `invalid_json`. Then validate and report all failures at once with 422 `validation_failed` and a `fields` map: `name` is required (after trimming) and at most 100 characters; `email` must parse with `net/mail.ParseAddress`. On success: 201, a `Location: /customers/{id}` header and the customer JSON.",
          check: "test",
          starter: `package main

import (
	"context"
	"encoding/json"
	"net/http"
	"sync"
)

type Customer struct {
	ID    int64  \`json:"id"\`
	Name  string \`json:"name"\`
	Email string \`json:"email"\`
}

type memRepo struct {
	mu     sync.Mutex
	nextID int64
	rows   map[int64]Customer
}

func (r *memRepo) Create(_ context.Context, c Customer) (Customer, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.nextID++
	c.ID = r.nextID
	r.rows[c.ID] = c
	return c, nil
}

type Handler struct{ repo *memRepo }

func (h *Handler) Routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /customers", h.create)
	return mux
}

type createCustomerRequest struct {
	Name  string \`json:"name"\`
	Email string \`json:"email"\`
}

func (h *Handler) create(w http.ResponseWriter, r *http.Request) {
	var in createCustomerRequest
	_ = json.NewDecoder(r.Body).Decode(&in) // TODO: strict decoding, validation, Location header
	c, _ := h.repo.Create(r.Context(), Customer{Name: in.Name, Email: in.Email})
	writeJSON(w, http.StatusOK, c)
}

type apiError struct {
	Code    string            \`json:"code"\`
	Message string            \`json:"message"\`
	Fields  map[string]string \`json:"fields,omitempty"\`
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, status int, e apiError) {
	writeJSON(w, status, map[string]apiError{"error": e})
}

func main() {
	h := &Handler{repo: &memRepo{rows: map[int64]Customer{}}}
	_ = h.Routes()
	_ = writeError
}`,
          tests: `package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

type errorEnvelope struct {
	Error struct {
		Code   string            \`json:"code"\`
		Fields map[string]string \`json:"fields"\`
	} \`json:"error"\`
}

func post(h http.Handler, body string) *httptest.ResponseRecorder {
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodPost, "/customers", strings.NewReader(body)))
	return rec
}

func newAPI() http.Handler { return (&Handler{repo: &memRepo{rows: map[int64]Customer{}}}).Routes() }

func TestCreateOK(t *testing.T) {
	rec := post(newAPI(), \`{"name":"  Meera  ","email":"meera@example.com"}\`)
	if rec.Code != http.StatusCreated {
		t.Fatalf("status = %d, want 201; body %s", rec.Code, rec.Body)
	}
	if loc := rec.Header().Get("Location"); loc != "/customers/1" {
		t.Fatalf("Location = %q, want /customers/1", loc)
	}
	var c Customer
	if err := json.Unmarshal(rec.Body.Bytes(), &c); err != nil || c.ID != 1 || c.Name != "Meera" || c.Email != "meera@example.com" {
		t.Fatalf("body = %s (name must be trimmed)", rec.Body)
	}
}

func TestMalformed(t *testing.T) {
	for _, body := range []string{
		\`not json\`,
		\`{"name":"A","email":"a@b.co","emial":"typo"}\`,
		\`{"name":"A","email":"a@b.co"} {"again":1}\`,
		\`{"name":42,"email":"a@b.co"}\`,
	} {
		rec := post(newAPI(), body)
		var env errorEnvelope
		_ = json.Unmarshal(rec.Body.Bytes(), &env)
		if rec.Code != http.StatusBadRequest || env.Error.Code != "invalid_json" {
			t.Errorf("body %s: got %d %q, want 400 invalid_json", body, rec.Code, env.Error.Code)
		}
	}
}

func TestValidation(t *testing.T) {
	long := strings.Repeat("x", 101)
	rec := post(newAPI(), \`{"name":"   ","email":"not-an-email"}\`)
	var env errorEnvelope
	_ = json.Unmarshal(rec.Body.Bytes(), &env)
	if rec.Code != http.StatusUnprocessableEntity || env.Error.Code != "validation_failed" {
		t.Fatalf("got %d %q, want 422 validation_failed", rec.Code, env.Error.Code)
	}
	if env.Error.Fields["name"] == "" || env.Error.Fields["email"] == "" {
		t.Fatalf("both fields must be reported at once, got %v", env.Error.Fields)
	}

	rec = post(newAPI(), \`{"name":"\`+long+\`","email":"ok@example.com"}\`)
	env = errorEnvelope{}
	_ = json.Unmarshal(rec.Body.Bytes(), &env)
	if rec.Code != http.StatusUnprocessableEntity || env.Error.Fields["name"] == "" || len(env.Error.Fields) != 1 {
		t.Fatalf("101-char name: got %d %v", rec.Code, env.Error.Fields)
	}
}`,
          hints: [
            "`r.Body = http.MaxBytesReader(w, r.Body, 1<<20)`, then `dec := json.NewDecoder(r.Body); dec.DisallowUnknownFields()`.",
            "After `dec.Decode(&in)`, reject trailing data: `if dec.More() { ... }` or `dec.Decode(&struct{}{}) != io.EOF`.",
            "Build `fields := map[string]string{}`; trim the name and check `utf8.RuneCountInString(name) > 100`; `if _, err := mail.ParseAddress(email); err != nil`. If `len(fields) > 0` answer 422.",
          ],
          solution: `package main

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/mail"
	"strconv"
	"strings"
	"sync"
	"unicode/utf8"
)

const (
	maxBodyBytes  = 1 << 20
	maxNameLength = 100
)

type Customer struct {
	ID    int64  \`json:"id"\`
	Name  string \`json:"name"\`
	Email string \`json:"email"\`
}

type memRepo struct {
	mu     sync.Mutex
	nextID int64
	rows   map[int64]Customer
}

func (r *memRepo) Create(_ context.Context, c Customer) (Customer, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.nextID++
	c.ID = r.nextID
	r.rows[c.ID] = c
	return c, nil
}

type Handler struct{ repo *memRepo }

func (h *Handler) Routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /customers", h.create)
	return mux
}

type createCustomerRequest struct {
	Name  string \`json:"name"\`
	Email string \`json:"email"\`
}

// validate trims input in place and returns every field error at once.
func (in *createCustomerRequest) validate() map[string]string {
	fields := map[string]string{}
	in.Name = strings.TrimSpace(in.Name)
	in.Email = strings.TrimSpace(in.Email)
	switch {
	case in.Name == "":
		fields["name"] = "is required"
	case utf8.RuneCountInString(in.Name) > maxNameLength:
		fields["name"] = "must be at most 100 characters"
	}
	if _, err := mail.ParseAddress(in.Email); err != nil {
		fields["email"] = "must be a valid email address"
	}
	return fields
}

func decodeStrict(w http.ResponseWriter, r *http.Request, dst any) error {
	r.Body = http.MaxBytesReader(w, r.Body, maxBodyBytes)
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()
	if err := dec.Decode(dst); err != nil {
		return err
	}
	if err := dec.Decode(&struct{}{}); !errors.Is(err, io.EOF) {
		return errors.New("body must contain a single JSON object")
	}
	return nil
}

func (h *Handler) create(w http.ResponseWriter, r *http.Request) {
	var in createCustomerRequest
	if err := decodeStrict(w, r, &in); err != nil {
		writeError(w, http.StatusBadRequest, apiError{Code: "invalid_json", Message: err.Error()})
		return
	}
	if fields := in.validate(); len(fields) > 0 {
		writeError(w, http.StatusUnprocessableEntity, apiError{
			Code: "validation_failed", Message: "request has invalid fields", Fields: fields,
		})
		return
	}
	c, err := h.repo.Create(r.Context(), Customer{Name: in.Name, Email: in.Email})
	if err != nil {
		writeError(w, http.StatusInternalServerError, apiError{Code: "internal", Message: "internal error"})
		return
	}
	w.Header().Set("Location", "/customers/"+strconv.FormatInt(c.ID, 10))
	writeJSON(w, http.StatusCreated, c)
}

type apiError struct {
	Code    string            \`json:"code"\`
	Message string            \`json:"message"\`
	Fields  map[string]string \`json:"fields,omitempty"\`
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, status int, e apiError) {
	writeJSON(w, status, map[string]apiError{"error": e})
}

func main() {
	h := &Handler{repo: &memRepo{rows: map[int64]Customer{}}}
	_ = h.Routes()
}`,
          explain: "`json.Decoder` is lenient by default: unknown fields are ignored and a second JSON value after the first is never read. `DisallowUnknownFields` plus the trailing-data check makes the API contract strict, so client bugs surface as 400s instead of silently dropped data. Returning every field error in one 422 saves clients a fix-one-resubmit loop. Validation lives on the request type, which keeps the handler a straight line and makes the rules unit-testable on their own.",
        },
        {
          id: "domain-errors",
          title: "Service rules and one error mapper",
          task: "Add the business rule \"email must be unique (case-insensitive)\" in the service, returning `ErrEmailTaken`; the in-memory repo enforces it atomically under its lock (as a UNIQUE index would). Then implement `toHTTP(err)` so the handler maps domain errors in one place: `ErrInvalidInput` → 422 `invalid_input`, `ErrEmailTaken` → 409 `conflict`, `ErrNotFound` → 404 `not_found`, anything else → 500 `internal` with a fixed message.",
          check: "test",
          starter: `package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"sync"
)

type Customer struct {
	ID    int64  \`json:"id"\`
	Name  string \`json:"name"\`
	Email string \`json:"email"\`
}

var (
	ErrNotFound     = errors.New("not found")
	ErrEmailTaken   = errors.New("email already registered")
	ErrInvalidInput = errors.New("invalid input")
)

type CustomerRepo interface {
	Create(ctx context.Context, c Customer) (Customer, error)
}

type memRepo struct {
	mu     sync.Mutex
	nextID int64
	rows   map[int64]Customer
}

// Create inserts c. TODO: return ErrEmailTaken if the email exists (like a UNIQUE index).
func (r *memRepo) Create(_ context.Context, c Customer) (Customer, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.nextID++
	c.ID = r.nextID
	r.rows[c.ID] = c
	return c, nil
}

type Service struct{ repo CustomerRepo }

// Register normalises input and creates the customer.
func (s *Service) Register(ctx context.Context, name, email string) (Customer, error) {
	name, email = strings.TrimSpace(name), strings.TrimSpace(email)
	if name == "" || !strings.Contains(email, "@") {
		return Customer{}, fmt.Errorf("register: %w", ErrInvalidInput)
	}
	// TODO: normalise the email so uniqueness is case-insensitive.
	return s.repo.Create(ctx, Customer{Name: name, Email: email})
}

// toHTTP maps any error from the service to a status, a stable code and a safe message.
func toHTTP(err error) (status int, code, message string) {
	_ = err
	return http.StatusInternalServerError, "internal", "internal error" // TODO
}

type Handler struct{ svc *Service }

func (h *Handler) Routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /customers", h.create)
	return mux
}

func (h *Handler) create(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Name  string \`json:"name"\`
		Email string \`json:"email"\`
	}
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		writeError(w, http.StatusBadRequest, "invalid_json", "body must be a JSON object")
		return
	}
	c, err := h.svc.Register(r.Context(), in.Name, in.Email)
	if err != nil {
		status, code, msg := toHTTP(err)
		writeError(w, status, code, msg)
		return
	}
	writeJSON(w, http.StatusCreated, c)
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, status int, code, msg string) {
	writeJSON(w, status, map[string]map[string]string{"error": {"code": code, "message": msg}})
}

func main() {
	svc := &Service{repo: &memRepo{rows: map[int64]Customer{}}}
	_ = (&Handler{svc: svc}).Routes()
}`,
          tests: `package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
)

func post(h http.Handler, body string) (int, string) {
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodPost, "/customers", strings.NewReader(body)))
	var env struct {
		Error struct{ Code, Message string } \`json:"error"\`
	}
	_ = json.Unmarshal(rec.Body.Bytes(), &env)
	return rec.Code, env.Error.Code
}

func newAPI() http.Handler {
	return (&Handler{svc: &Service{repo: &memRepo{rows: map[int64]Customer{}}}}).Routes()
}

func TestToHTTP(t *testing.T) {
	cases := []struct {
		err    error
		status int
		code   string
	}{
		{fmt.Errorf("register: %w", ErrInvalidInput), 422, "invalid_input"},
		{fmt.Errorf("create: %w", ErrEmailTaken), 409, "conflict"},
		{fmt.Errorf("get 7: %w", ErrNotFound), 404, "not_found"},
		{errors.New("pq: password authentication failed for user app"), 500, "internal"},
	}
	for _, c := range cases {
		status, code, msg := toHTTP(c.err)
		if status != c.status || code != c.code {
			t.Errorf("toHTTP(%v) = %d %q, want %d %q", c.err, status, code, c.status, c.code)
		}
		if status == 500 && strings.Contains(msg, "password") {
			t.Errorf("500 message leaks the cause: %q", msg)
		}
	}
}

func TestDuplicateEmailIsConflict(t *testing.T) {
	api := newAPI()
	if status, _ := post(api, \`{"name":"Asha","email":"asha@example.com"}\`); status != 201 {
		t.Fatalf("first create = %d, want 201", status)
	}
	if status, code := post(api, \`{"name":"Asha 2","email":"  ASHA@example.COM "}\`); status != 409 || code != "conflict" {
		t.Fatalf("duplicate (different case) = %d %q, want 409 conflict", status, code)
	}
	if status, code := post(api, \`{"name":"","email":"x"}\`); status != 422 || code != "invalid_input" {
		t.Fatalf("invalid = %d %q, want 422 invalid_input", status, code)
	}
}

func TestConcurrentDuplicates(t *testing.T) {
	api := newAPI()
	var created atomic.Int32
	var wg sync.WaitGroup
	for range 20 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if status, _ := post(api, \`{"name":"Race","email":"race@example.com"}\`); status == 201 {
				created.Add(1)
			}
		}()
	}
	wg.Wait()
	if n := created.Load(); n != 1 {
		t.Fatalf("%d customers created with the same email, want exactly 1", n)
	}
}

func TestRepoUniqueness(t *testing.T) {
	repo := &memRepo{rows: map[int64]Customer{}}
	if _, err := repo.Create(context.Background(), Customer{Name: "A", Email: "a@x.io"}); err != nil {
		t.Fatal(err)
	}
	if _, err := repo.Create(context.Background(), Customer{Name: "B", Email: "a@x.io"}); !errors.Is(err, ErrEmailTaken) {
		t.Fatalf("err = %v, want ErrEmailTaken", err)
	}
}`,
          hints: [
            "In `Register`, normalise with `email = strings.ToLower(email)` before calling the repo. Normalisation is a business rule, so it belongs in the service.",
            "In `memRepo.Create`, loop over `r.rows` (or keep a `byEmail` map) while holding the lock and return `fmt.Errorf(\"create %s: %w\", c.Email, ErrEmailTaken)`. Checking and inserting under one lock is what makes it race-free.",
            "`toHTTP`: a `switch { case errors.Is(err, ErrInvalidInput): return 422, \"invalid_input\", \"...\" ... }` with a default 500 and a fixed message.",
          ],
          solution: `package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"sync"
)

type Customer struct {
	ID    int64  \`json:"id"\`
	Name  string \`json:"name"\`
	Email string \`json:"email"\`
}

var (
	ErrNotFound     = errors.New("not found")
	ErrEmailTaken   = errors.New("email already registered")
	ErrInvalidInput = errors.New("invalid input")
)

type CustomerRepo interface {
	Create(ctx context.Context, c Customer) (Customer, error)
}

type memRepo struct {
	mu      sync.Mutex
	nextID  int64
	rows    map[int64]Customer
	byEmail map[string]int64 // plays the role of a UNIQUE index
}

// Create inserts c, or returns ErrEmailTaken if the email exists.
func (r *memRepo) Create(_ context.Context, c Customer) (Customer, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.byEmail == nil {
		r.byEmail = make(map[string]int64)
	}
	if _, taken := r.byEmail[c.Email]; taken {
		return Customer{}, fmt.Errorf("create %s: %w", c.Email, ErrEmailTaken)
	}
	r.nextID++
	c.ID = r.nextID
	r.rows[c.ID] = c
	r.byEmail[c.Email] = c.ID
	return c, nil
}

type Service struct{ repo CustomerRepo }

// Register normalises input and creates the customer.
func (s *Service) Register(ctx context.Context, name, email string) (Customer, error) {
	name = strings.TrimSpace(name)
	email = strings.ToLower(strings.TrimSpace(email))
	if name == "" || !strings.Contains(email, "@") {
		return Customer{}, fmt.Errorf("register: %w", ErrInvalidInput)
	}
	c, err := s.repo.Create(ctx, Customer{Name: name, Email: email})
	if err != nil {
		return Customer{}, fmt.Errorf("register: %w", err)
	}
	return c, nil
}

// toHTTP maps any error from the service to a status, a stable code and a safe message.
func toHTTP(err error) (status int, code, message string) {
	switch {
	case errors.Is(err, ErrInvalidInput):
		return http.StatusUnprocessableEntity, "invalid_input", "name and a valid email are required"
	case errors.Is(err, ErrEmailTaken):
		return http.StatusConflict, "conflict", "email already registered"
	case errors.Is(err, ErrNotFound):
		return http.StatusNotFound, "not_found", "resource not found"
	default:
		return http.StatusInternalServerError, "internal", "internal error"
	}
}

type Handler struct{ svc *Service }

func (h *Handler) Routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /customers", h.create)
	return mux
}

func (h *Handler) create(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Name  string \`json:"name"\`
		Email string \`json:"email"\`
	}
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		writeError(w, http.StatusBadRequest, "invalid_json", "body must be a JSON object")
		return
	}
	c, err := h.svc.Register(r.Context(), in.Name, in.Email)
	if err != nil {
		status, code, msg := toHTTP(err)
		writeError(w, status, code, msg)
		return
	}
	writeJSON(w, http.StatusCreated, c)
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, status int, code, msg string) {
	writeJSON(w, status, map[string]map[string]string{"error": {"code": code, "message": msg}})
}

func main() {
	svc := &Service{repo: &memRepo{rows: map[int64]Customer{}}}
	_ = (&Handler{svc: svc}).Routes()
}`,
          explain: "Sentinel errors wrapped with `%w` keep their identity through every layer, so `errors.Is` works no matter how much context was added, and one `toHTTP` keeps status codes consistent across all endpoints (in Fiber it would be the `ErrorHandler`). The concurrent test is the important one: a \"check if exists, then insert\" in the service would let several of the 20 requests through. Uniqueness has to be enforced atomically where the data lives: a UNIQUE index in Postgres, a lock here.",
        },
        {
          id: "keyset-pagination",
          title: "Keyset pagination",
          task: "Implement `GET /customers?limit=N&after=ID`: return up to `limit` customers with `id > after`, ordered by id, as `{\"items\":[...],\"next_after\":ID}` where `next_after` is present only when more rows exist. `limit` defaults to 20, must be 1–100, and `after` defaults to 0; bad values answer 400 `invalid_query`. The repo's `List(ctx, after, limit)` must return rows in id order; fetch `limit+1` to know if there is a next page.",
          check: "test",
          starter: `package main

import (
	"context"
	"encoding/json"
	"net/http"
	"sync"
)

type Customer struct {
	ID   int64  \`json:"id"\`
	Name string \`json:"name"\`
}

type memRepo struct {
	mu   sync.Mutex
	rows map[int64]Customer
}

// List returns up to limit customers with ID > after, ordered by ID.
func (r *memRepo) List(_ context.Context, after int64, limit int) ([]Customer, error) {
	_, _ = after, limit
	return nil, nil // TODO
}

type page struct {
	Items     []Customer \`json:"items"\`
	NextAfter *int64     \`json:"next_after,omitempty"\`
}

type Handler struct{ repo *memRepo }

func (h *Handler) Routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /customers", h.list)
	return mux
}

func (h *Handler) list(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, page{Items: []Customer{}}) // TODO
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, status int, code, msg string) {
	writeJSON(w, status, map[string]map[string]string{"error": {"code": code, "message": msg}})
}

func main() {
	_ = (&Handler{repo: &memRepo{rows: map[int64]Customer{}}}).Routes()
	_ = writeError
}`,
          tests: `package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"
)

func seeded(n int) http.Handler {
	rows := map[int64]Customer{}
	for i := 1; i <= n; i++ {
		id := int64(i * 10) // ids are not contiguous: 10, 20, 30, ...
		rows[id] = Customer{ID: id, Name: fmt.Sprintf("c%d", i)}
	}
	return (&Handler{repo: &memRepo{rows: rows}}).Routes()
}

type pageJSON struct {
	Items     []Customer \`json:"items"\`
	NextAfter *int64     \`json:"next_after"\`
}

func get(t *testing.T, h http.Handler, url string) (int, pageJSON, string) {
	t.Helper()
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, url, nil))
	var p pageJSON
	_ = json.Unmarshal(rec.Body.Bytes(), &p)
	return rec.Code, p, rec.Body.String()
}

func ids(p pageJSON) []int64 {
	out := []int64{}
	for _, c := range p.Items {
		out = append(out, c.ID)
	}
	return out
}

func TestWalkAllPages(t *testing.T) {
	h := seeded(5)
	var seen []int64
	url := "/customers?limit=2"
	for pages := 0; ; pages++ {
		if pages > 5 {
			t.Fatal("pagination never ended")
		}
		status, p, raw := get(t, h, url)
		if status != http.StatusOK {
			t.Fatalf("GET %s = %d %s", url, status, raw)
		}
		seen = append(seen, ids(p)...)
		if p.NextAfter == nil {
			break
		}
		url = fmt.Sprintf("/customers?limit=2&after=%d", *p.NextAfter)
	}
	if fmt.Sprint(seen) != "[10 20 30 40 50]" {
		t.Fatalf("walked %v, want [10 20 30 40 50] exactly once each", seen)
	}
}

func TestLastPageHasNoCursor(t *testing.T) {
	_, p, raw := get(t, seeded(4), "/customers?limit=2&after=20")
	if fmt.Sprint(ids(p)) != "[30 40]" || p.NextAfter != nil {
		t.Fatalf("got %s, want ids [30 40] and no next_after", raw)
	}
}

func TestDefaultsAndEmpty(t *testing.T) {
	_, p, _ := get(t, seeded(25), "/customers")
	if len(p.Items) != 20 || p.NextAfter == nil || *p.NextAfter != 200 {
		t.Fatalf("default page: %d items, next_after %v; want 20 and 200", len(p.Items), p.NextAfter)
	}
	_, _, raw := get(t, seeded(0), "/customers")
	if raw != "{\\"items\\":[]}\\n" {
		t.Fatalf("empty list body = %q, want {\\"items\\":[]}", raw)
	}
}

func TestBadQuery(t *testing.T) {
	for _, url := range []string{"/customers?limit=0", "/customers?limit=101", "/customers?limit=x", "/customers?after=-1", "/customers?after=abc"} {
		if status, _, _ := get(t, seeded(3), url); status != http.StatusBadRequest {
			t.Errorf("GET %s = %d, want 400", url, status)
		}
	}
}`,
          hints: [
            "In `List`, collect rows with `ID > after` into a slice, `slices.SortFunc(out, func(a, b Customer) int { return cmp.Compare(a.ID, b.ID) })`, then truncate to `limit`. A SQL version is `WHERE id > $1 ORDER BY id LIMIT $2`.",
            "Parse with a small helper: empty string → default, otherwise `strconv.Atoi` / `ParseInt` and range-check.",
            "Call `List(ctx, after, limit+1)`. If you got more than `limit`, trim to `limit` and set `next_after` to the last returned item's ID. Initialise items to `[]Customer{}` so an empty page encodes as `[]`, not `null`.",
          ],
          solution: `package main

import (
	"cmp"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"slices"
	"strconv"
	"sync"
)

const (
	defaultLimit = 20
	maxLimit     = 100
)

type Customer struct {
	ID   int64  \`json:"id"\`
	Name string \`json:"name"\`
}

type memRepo struct {
	mu   sync.Mutex
	rows map[int64]Customer
}

// List returns up to limit customers with ID > after, ordered by ID.
// SQL equivalent: SELECT id, name FROM customers WHERE id > $1 ORDER BY id LIMIT $2
func (r *memRepo) List(_ context.Context, after int64, limit int) ([]Customer, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	out := make([]Customer, 0, len(r.rows))
	for _, c := range r.rows {
		if c.ID > after {
			out = append(out, c)
		}
	}
	slices.SortFunc(out, func(a, b Customer) int { return cmp.Compare(a.ID, b.ID) })
	return out[:min(limit, len(out))], nil
}

type page struct {
	Items     []Customer \`json:"items"\`
	NextAfter *int64     \`json:"next_after,omitempty"\`
}

type Handler struct{ repo *memRepo }

func (h *Handler) Routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /customers", h.list)
	return mux
}

var errBadQuery = errors.New("bad query parameter")

func parseQuery(r *http.Request) (after int64, limit int, err error) {
	q := r.URL.Query()
	limit = defaultLimit
	if s := q.Get("limit"); s != "" {
		if limit, err = strconv.Atoi(s); err != nil || limit < 1 || limit > maxLimit {
			return 0, 0, errBadQuery
		}
	}
	if s := q.Get("after"); s != "" {
		if after, err = strconv.ParseInt(s, 10, 64); err != nil || after < 0 {
			return 0, 0, errBadQuery
		}
	}
	return after, limit, nil
}

func (h *Handler) list(w http.ResponseWriter, r *http.Request) {
	after, limit, err := parseQuery(r)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid_query", "limit must be 1-100 and after a non-negative id")
		return
	}
	rows, err := h.repo.List(r.Context(), after, limit+1) // one extra row tells us if there is a next page
	if err != nil {
		writeError(w, http.StatusInternalServerError, "internal", "internal error")
		return
	}
	resp := page{Items: []Customer{}}
	if len(rows) > limit {
		rows = rows[:limit]
		next := rows[len(rows)-1].ID
		resp.NextAfter = &next
	}
	resp.Items = append(resp.Items, rows...)
	writeJSON(w, http.StatusOK, resp)
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, status int, code, msg string) {
	writeJSON(w, status, map[string]map[string]string{"error": {"code": code, "message": msg}})
}

func main() {
	_ = (&Handler{repo: &memRepo{rows: map[int64]Customer{}}}).Routes()
}`,
          explain: "OFFSET pagination makes Postgres read and discard every skipped row (page 5000 is slow) and returns duplicates or gaps when rows are inserted between requests. Keyset pagination (`WHERE id > $after ORDER BY id LIMIT n`) uses the primary-key index to jump straight to the page and is stable under concurrent inserts. The `limit+1` trick answers \"is there a next page\" without a `COUNT(*)`. For public APIs, encode the cursor as an opaque base64 token so you can later change it to `(created_at, id)` without breaking clients.",
        },
      ],
      interview: [
        { q: "Where do you put validation: handler, service, or database?", a: "All three, for different things. The handler validates shape (well-formed JSON, types, required fields) and returns 400/422. The service enforces business rules that need context (a customer may have at most 3 active cards). The database enforces invariants that must hold under concurrency (UNIQUE, FOREIGN KEY, CHECK amount > 0), because application checks race." },
        { q: "Why define the repository interface in the service package rather than next to the Postgres implementation?", a: "The consumer owns the abstraction: the service declares exactly the methods it needs, so fakes are tiny and the dependency points inward (the storage package imports the domain, not the other way around). It also prevents one giant interface shared by every consumer." },
        { q: "How would you migrate this service from Fiber to net/http (or the reverse) safely?", a: "Because handlers only translate HTTP to service calls, the migration touches the transport layer only: port route by route behind the same contract tests (httptest-driven tests that assert status codes and JSON bodies), keep the service and repositories unchanged, and watch for Fiber-specific behaviour like fasthttp's reused buffers (values must be copied before being retained) and differences in default timeouts and body limits." },
      ],
    },

    // ──────────────────────────────────────────────────────── graceful-shutdown
    {
      id: "graceful-shutdown",
      title: "Graceful shutdown & health probes",
      summary: "Server timeouts, signal.NotifyContext, Shutdown with a deadline, draining workers, and readiness vs liveness.",
      minutes: 50,
      theory: [
        { type: "p", text: "Every deploy, autoscale-down and node drain sends your process `SIGTERM`. A service that exits immediately drops in-flight requests (users see 502s) and abandons half-done background jobs. Graceful shutdown means: stop accepting new work, finish what is in flight within a deadline, release resources, then exit." },
        { type: "h", text: "Timeouts on http.Server" },
        { type: "p", text: "`http.ListenAndServe(addr, h)` uses a server with no timeouts: a client that sends headers one byte per minute (Slowloris) holds a goroutine and a file descriptor forever. Always build an `http.Server` yourself." },
        { type: "code", label: "server.go", code: `srv := &http.Server{
	Addr:              ":8080",
	Handler:           h,
	ReadHeaderTimeout: 5 * time.Second,   // Slowloris protection
	ReadTimeout:       15 * time.Second,  // whole request incl. body
	WriteTimeout:      30 * time.Second,  // handler + response write
	IdleTimeout:       120 * time.Second, // keep-alive connections
	MaxHeaderBytes:    1 << 20,
	BaseContext:       func(net.Listener) context.Context { return appCtx },
}` },
        { type: "tip", text: "`WriteTimeout` is a hard deadline on the connection, so it also kills long downloads and SSE streams. Give such routes their own deadline with `http.NewResponseController(w).SetWriteDeadline(...)`, and use `http.TimeoutHandler` or a `context.WithTimeout` per route for handler budgets." },
        { type: "h", text: "The shutdown sequence" },
        { type: "code", label: "main.go (production shape)", code: `func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	go func() {
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatal(err)
		}
	}()

	<-ctx.Done()  // SIGTERM arrived
	stop()        // a second Ctrl+C now kills the process immediately

	ready.Store(false)        // 1. fail readiness so the load balancer stops routing here
	time.Sleep(5 * time.Second) //    give it a few probe periods to notice

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil { // 2. close listeners, wait for in-flight
		log.Printf("forced shutdown: %v", err)
	}
	workers.Stop(shutdownCtx) // 3. drain background jobs
	db.Close()                // 4. release resources last
}` },
        { type: "list", items: [
          "`Shutdown` closes the listeners, closes idle keep-alive connections, and waits for active requests to finish or the context to expire. It returns immediately-closing `Serve` with `http.ErrServerClosed`, which is not an error.",
          "`Shutdown` does not wait for hijacked connections (WebSockets) or goroutines your handlers started; use `srv.RegisterOnShutdown` and your own WaitGroups for those.",
          "Keep the total under the orchestrator's grace period (`terminationGracePeriodSeconds`, 30s by default in Kubernetes), or you get `SIGKILL` mid-drain.",
          "Use `context.WithoutCancel(ctx)` or `context.Background()` for the shutdown deadline: deriving it from the already-cancelled signal context gives you zero time to drain.",
        ] },
        { type: "h", text: "Liveness vs readiness" },
        { type: "list", items: [
          "Liveness (`/healthz`): \"is this process wedged?\" Failing it gets the container restarted. It must not check dependencies: if Postgres is down, restarting every pod makes things worse.",
          "Readiness (`/readyz`): \"should I receive traffic right now?\" Failing it removes the pod from the load balancer without restarting it. Check critical dependencies (with a short timeout) and fail it while draining.",
          "Startup probes cover slow boots (migrations, cache warm-up) so liveness does not kill a pod that is still starting.",
        ] },
        { type: "warn", text: "A common outage pattern: liveness pings the database, the database has a blip, every pod fails liveness at once and restarts, and the restart storm (cold caches, connection floods) turns a 10-second blip into a 10-minute outage." },
      ],
      example: {
        title: "Draining an in-flight request (simulated SIGTERM)",
        code: `package main

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"strings"
	"sync/atomic"
	"time"
)

var client = &http.Client{Timeout: 5 * time.Second}

func fetch(url string) string {
	resp, err := client.Get(url)
	if err != nil {
		return "error: " + err.Error()
	}
	defer resp.Body.Close()
	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return "error: " + err.Error()
	}
	return fmt.Sprintf("%d %s", resp.StatusCode, strings.TrimSpace(string(body)))
}

func main() {
	var ready atomic.Bool
	started := make(chan struct{})
	release := make(chan struct{})

	mux := http.NewServeMux()
	mux.HandleFunc("GET /readyz", func(w http.ResponseWriter, _ *http.Request) {
		if !ready.Load() {
			http.Error(w, "draining", http.StatusServiceUnavailable)
			return
		}
		fmt.Fprint(w, "ok")
	})
	mux.HandleFunc("GET /report", func(w http.ResponseWriter, _ *http.Request) {
		close(started)
		<-release // a slow request, e.g. generating a PDF
		fmt.Fprint(w, "report ready")
	})

	srv := &http.Server{
		Handler:           mux,
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       120 * time.Second,
	}
	ln, err := net.Listen("tcp", "127.0.0.1:0") // a random free port
	if err != nil {
		fmt.Println("listen:", err)
		return
	}
	base := "http://" + ln.Addr().String()

	serveErr := make(chan error, 1)
	go func() { serveErr <- srv.Serve(ln) }()
	ready.Store(true)

	// Production: ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	ctx, stop := context.WithCancel(context.Background())
	defer stop()

	inflight := make(chan string, 1)
	go func() { inflight <- fetch(base + "/report") }()
	<-started
	fmt.Println("1. slow request in flight")

	stop() // simulate SIGTERM
	<-ctx.Done()
	ready.Store(false)
	fmt.Println("2. signal received; /readyz says:", fetch(base+"/readyz"))

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	shutdownErr := make(chan error, 1)
	go func() { shutdownErr <- srv.Shutdown(shutdownCtx) }()
	fmt.Println("3. Shutdown called: no new connections, waiting for in-flight requests")

	close(release)
	fmt.Println("4. in-flight request completed:", <-inflight)
	fmt.Println("5. Shutdown returned:", <-shutdownErr)
	fmt.Println("6. Serve returned ErrServerClosed:", errors.Is(<-serveErr, http.ErrServerClosed))
}`,
        output: `1. slow request in flight
2. signal received; /readyz says: 503 draining
3. Shutdown called: no new connections, waiting for in-flight requests
4. in-flight request completed: 200 report ready
5. Shutdown returned: <nil>
6. Serve returned ErrServerClosed: true`,
        notes: [
          "Cancelling a context by hand stands in for the signal, so the sequence is reproducible. `signal.NotifyContext` gives you exactly such a context, cancelled on SIGTERM.",
          "Listening on `127.0.0.1:0` asks the OS for a free port, which is how tests start real servers without port clashes.",
        ],
      },
      challenges: [
        {
          id: "server-timeouts",
          title: "A hardened http.Server",
          task: "Write `newServer(base, addr, h)` returning an `*http.Server` with `ReadHeaderTimeout` 5s, `ReadTimeout` 15s, `WriteTimeout` 30s, `IdleTimeout` 120s, `MaxHeaderBytes` 1 MiB, and a `BaseContext` so every request context derives from `base` (cancel `base` on shutdown and long handlers notice). Use named constants, not magic numbers.",
          check: "test",
          starter: `package main

import (
	"context"
	"fmt"
	"net/http"
)

func newServer(base context.Context, addr string, h http.Handler) *http.Server {
	_ = base
	return &http.Server{Addr: addr, Handler: h} // TODO: timeouts, limits, BaseContext
}

func main() {
	srv := newServer(context.Background(), ":8080", http.NotFoundHandler())
	fmt.Println(srv.Addr)
}`,
          tests: `package main

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestTimeouts(t *testing.T) {
	srv := newServer(context.Background(), ":9999", http.NotFoundHandler())
	checks := []struct {
		name      string
		got, want time.Duration
	}{
		{"ReadHeaderTimeout", srv.ReadHeaderTimeout, 5 * time.Second},
		{"ReadTimeout", srv.ReadTimeout, 15 * time.Second},
		{"WriteTimeout", srv.WriteTimeout, 30 * time.Second},
		{"IdleTimeout", srv.IdleTimeout, 120 * time.Second},
	}
	for _, c := range checks {
		if c.got != c.want {
			t.Errorf("%s = %v, want %v", c.name, c.got, c.want)
		}
	}
	if srv.MaxHeaderBytes != 1<<20 {
		t.Errorf("MaxHeaderBytes = %d, want %d", srv.MaxHeaderBytes, 1<<20)
	}
	if srv.Addr != ":9999" || srv.Handler == nil {
		t.Errorf("Addr/Handler not set: %q %v", srv.Addr, srv.Handler)
	}
}

type appKey struct{}

func TestBaseContext(t *testing.T) {
	base := context.WithValue(context.Background(), appKey{}, "payments-api")
	h := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		name, _ := r.Context().Value(appKey{}).(string)
		_, _ = io.WriteString(w, name)
	})
	ts := httptest.NewUnstartedServer(nil)
	ts.Config = newServer(base, "", h)
	ts.Start()
	defer ts.Close()

	resp, err := ts.Client().Get(ts.URL)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	body, _ := io.ReadAll(resp.Body)
	if string(body) != "payments-api" {
		t.Fatalf("request context does not derive from base: got %q", body)
	}
}`,
          hints: [
            "Declare `const ( readHeaderTimeout = 5 * time.Second; ... )` and use them in the struct literal.",
            "`BaseContext` has the signature `func(net.Listener) context.Context`; return `base` from it.",
            "`1 << 20` is 1 MiB.",
          ],
          solution: `package main

import (
	"context"
	"fmt"
	"net"
	"net/http"
	"time"
)

const (
	readHeaderTimeout = 5 * time.Second
	readTimeout       = 15 * time.Second
	writeTimeout      = 30 * time.Second
	idleTimeout       = 120 * time.Second
	maxHeaderBytes    = 1 << 20
)

func newServer(base context.Context, addr string, h http.Handler) *http.Server {
	return &http.Server{
		Addr:              addr,
		Handler:           h,
		ReadHeaderTimeout: readHeaderTimeout,
		ReadTimeout:       readTimeout,
		WriteTimeout:      writeTimeout,
		IdleTimeout:       idleTimeout,
		MaxHeaderBytes:    maxHeaderBytes,
		BaseContext:       func(net.Listener) context.Context { return base },
	}
}

func main() {
	srv := newServer(context.Background(), ":8080", http.NotFoundHandler())
	fmt.Println(srv.Addr)
}`,
          explain: "Each timeout closes a different attack or failure mode: slow headers, slow bodies, stuck handlers, and idle keep-alives that pin file descriptors. `BaseContext` ties request contexts to the application's lifetime, so cancelling `base` during shutdown makes DB queries and outbound calls in long handlers abort promptly instead of holding up `Shutdown`. Sonar and gosec both flag an `http.Server` without `ReadHeaderTimeout` (G112).",
        },
        {
          id: "health-probes",
          title: "Liveness and readiness handlers",
          task: "Implement `Health`: `Liveness` always answers 200 `{\"status\":\"ok\"}` and never touches dependencies. `Readiness` answers 503 `{\"status\":\"draining\"}` after `StartDraining()`, 503 `{\"status\":\"unavailable\"}` if `ping` fails or takes longer than `timeout`, otherwise 200 `{\"status\":\"ok\"}`. It is safe to call from concurrent requests.",
          check: "test",
          starter: `package main

import (
	"context"
	"encoding/json"
	"net/http"
	"time"
)

type Health struct {
	ping    func(ctx context.Context) error // e.g. pgxpool.Pool.Ping
	timeout time.Duration
	// TODO: a draining flag that is safe for concurrent use
}

func (h *Health) StartDraining() {} // TODO

func (h *Health) Liveness(w http.ResponseWriter, r *http.Request) {
	writeStatus(w, http.StatusOK, "ok")
}

func (h *Health) Readiness(w http.ResponseWriter, r *http.Request) {
	writeStatus(w, http.StatusOK, "ok") // TODO
}

func writeStatus(w http.ResponseWriter, code int, status string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(map[string]string{"status": status})
}

func main() {
	h := &Health{ping: func(context.Context) error { return nil }, timeout: time.Second}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", h.Liveness)
	mux.HandleFunc("GET /readyz", h.Readiness)
}`,
          tests: `package main

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func probe(f http.HandlerFunc) (int, string) {
	rec := httptest.NewRecorder()
	f(rec, httptest.NewRequest(http.MethodGet, "/", nil))
	return rec.Code, strings.TrimSpace(rec.Body.String())
}

func TestReadyThenDraining(t *testing.T) {
	h := &Health{ping: func(context.Context) error { return nil }, timeout: time.Second}
	if code, body := probe(h.Readiness); code != 200 || body != \`{"status":"ok"}\` {
		t.Fatalf("ready: %d %s", code, body)
	}
	h.StartDraining()
	if code, body := probe(h.Readiness); code != 503 || body != \`{"status":"draining"}\` {
		t.Fatalf("draining: %d %s", code, body)
	}
	if code, _ := probe(h.Liveness); code != 200 {
		t.Fatalf("liveness must stay 200 while draining, got %d", code)
	}
}

func TestDependencyDown(t *testing.T) {
	var pings atomic.Int32
	h := &Health{ping: func(context.Context) error {
		pings.Add(1)
		return errors.New("connection refused")
	}, timeout: time.Second}

	if code, body := probe(h.Readiness); code != 503 || body != \`{"status":"unavailable"}\` {
		t.Fatalf("readiness with db down: %d %s", code, body)
	}
	before := pings.Load()
	if code, _ := probe(h.Liveness); code != 200 {
		t.Fatalf("liveness with db down = %d, want 200", code)
	}
	if pings.Load() != before {
		t.Fatal("liveness must not ping dependencies")
	}
}

func TestPingTimeout(t *testing.T) {
	var sawDeadline atomic.Bool
	h := &Health{ping: func(ctx context.Context) error {
		<-ctx.Done() // a hung dependency
		sawDeadline.Store(errors.Is(ctx.Err(), context.DeadlineExceeded))
		return ctx.Err()
	}, timeout: 20 * time.Millisecond}

	if code, _ := probe(h.Readiness); code != 503 {
		t.Fatalf("hung ping: got %d, want 503", code)
	}
	if !sawDeadline.Load() {
		t.Fatal("ping must receive a context with the probe timeout")
	}
}`,
          hints: [
            "Add `draining atomic.Bool` to the struct; `StartDraining` does `h.draining.Store(true)`.",
            "In `Readiness`, check draining first, then `ctx, cancel := context.WithTimeout(r.Context(), h.timeout); defer cancel()` and call `h.ping(ctx)`.",
            "Liveness stays as it is: proving the process can serve HTTP at all is its only job.",
          ],
          solution: `package main

import (
	"context"
	"encoding/json"
	"net/http"
	"sync/atomic"
	"time"
)

type Health struct {
	ping     func(ctx context.Context) error // e.g. pgxpool.Pool.Ping
	timeout  time.Duration
	draining atomic.Bool
}

func (h *Health) StartDraining() { h.draining.Store(true) }

// Liveness reports whether the process can serve HTTP. It never checks dependencies.
func (h *Health) Liveness(w http.ResponseWriter, _ *http.Request) {
	writeStatus(w, http.StatusOK, "ok")
}

// Readiness reports whether this instance should receive traffic.
func (h *Health) Readiness(w http.ResponseWriter, r *http.Request) {
	if h.draining.Load() {
		writeStatus(w, http.StatusServiceUnavailable, "draining")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), h.timeout)
	defer cancel()
	if err := h.ping(ctx); err != nil {
		writeStatus(w, http.StatusServiceUnavailable, "unavailable")
		return
	}
	writeStatus(w, http.StatusOK, "ok")
}

func writeStatus(w http.ResponseWriter, code int, status string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(map[string]string{"status": status})
}

func main() {
	h := &Health{ping: func(context.Context) error { return nil }, timeout: time.Second}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", h.Liveness)
	mux.HandleFunc("GET /readyz", h.Readiness)
}`,
          explain: "The flag is read by every probe request and written once by the shutdown path, so it needs to be atomic. The probe timeout must be shorter than the orchestrator's probe timeout (1s by default in Kubernetes), otherwise a hung database turns into hung probe goroutines piling up. Keeping liveness dependency-free is the single most important rule here: a dependency outage should take pods out of rotation, not restart them all.",
        },
        {
          id: "drain-workers",
          title: "A worker pool that drains on Stop",
          task: "Implement `Pool`: `NewPool(workers, queue)` starts the workers; `Submit` enqueues without blocking and returns `ErrQueueFull` when the queue is full or `ErrShuttingDown` after `Stop` began; `Stop(ctx)` stops accepting work, lets the workers finish everything already queued, and returns `ctx.Err()` if that takes longer than the context allows. `Stop` may be called more than once.",
          check: "test",
          starter: `package main

import (
	"context"
	"errors"
	"fmt"
)

var (
	ErrQueueFull    = errors.New("queue full")
	ErrShuttingDown = errors.New("pool is shutting down")
)

type Pool struct {
	// TODO: jobs channel, WaitGroup, closed flag + mutex
}

func NewPool(workers, queue int) *Pool {
	_, _ = workers, queue
	return &Pool{}
}

func (p *Pool) Submit(job func()) error {
	job() // TODO: enqueue instead of running inline
	return nil
}

func (p *Pool) Stop(ctx context.Context) error {
	_ = ctx
	return nil // TODO
}

func main() {
	p := NewPool(2, 10)
	for i := range 3 {
		_ = p.Submit(func() { fmt.Println("job", i) })
	}
	fmt.Println(p.Stop(context.Background()))
}`,
          tests: `package main

import (
	"context"
	"errors"
	"sync/atomic"
	"testing"
	"time"
)

func TestDrainsQueuedJobs(t *testing.T) {
	p := NewPool(2, 10)
	var done atomic.Int32
	for range 8 {
		if err := p.Submit(func() {
			time.Sleep(time.Millisecond)
			done.Add(1)
		}); err != nil {
			t.Fatalf("Submit: %v", err)
		}
	}
	if err := p.Stop(context.Background()); err != nil {
		t.Fatalf("Stop: %v", err)
	}
	if n := done.Load(); n != 8 {
		t.Fatalf("%d of 8 queued jobs ran before Stop returned", n)
	}
	if err := p.Submit(func() {}); !errors.Is(err, ErrShuttingDown) {
		t.Fatalf("Submit after Stop = %v, want ErrShuttingDown", err)
	}
	if err := p.Stop(context.Background()); err != nil {
		t.Fatalf("second Stop = %v, want nil", err)
	}
}

func TestQueueFull(t *testing.T) {
	p := NewPool(1, 1)
	started, block := make(chan struct{}), make(chan struct{})
	_ = p.Submit(func() { close(started); <-block }) // occupies the only worker
	<-started
	if err := p.Submit(func() {}); err != nil { // fills the queue
		t.Fatalf("second Submit: %v", err)
	}
	if err := p.Submit(func() {}); !errors.Is(err, ErrQueueFull) {
		t.Fatalf("third Submit = %v, want ErrQueueFull", err)
	}
	close(block)
	if err := p.Stop(context.Background()); err != nil {
		t.Fatal(err)
	}
}

func TestStopDeadline(t *testing.T) {
	p := NewPool(1, 1)
	started, block := make(chan struct{}), make(chan struct{})
	defer close(block)
	_ = p.Submit(func() { close(started); <-block })
	<-started

	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Millisecond)
	defer cancel()
	if err := p.Stop(ctx); !errors.Is(err, context.DeadlineExceeded) {
		t.Fatalf("Stop with a stuck job = %v, want context.DeadlineExceeded", err)
	}
}`,
          hints: [
            "Fields: `jobs chan func()`, `wg sync.WaitGroup`, `mu sync.Mutex`, `closed bool`. `NewPool` makes `jobs` with capacity `queue` and starts `workers` goroutines that `for job := range p.jobs { job() }`.",
            "`Submit`: lock, return `ErrShuttingDown` if closed, then `select { case p.jobs <- job: return nil; default: return ErrQueueFull }`. Holding the lock while sending is what makes it impossible to send on a closed channel.",
            "`Stop`: under the lock, close `jobs` only if not already closed. Then wait for `wg` in a goroutine that closes a `done` channel, and `select` on `done` vs `ctx.Done()`.",
          ],
          solution: `package main

import (
	"context"
	"errors"
	"fmt"
	"sync"
)

var (
	ErrQueueFull    = errors.New("queue full")
	ErrShuttingDown = errors.New("pool is shutting down")
)

type Pool struct {
	jobs   chan func()
	wg     sync.WaitGroup
	mu     sync.Mutex // guards closed and sending on jobs
	closed bool
}

func NewPool(workers, queue int) *Pool {
	p := &Pool{jobs: make(chan func(), queue)}
	p.wg.Add(workers)
	for range workers {
		go func() {
			defer p.wg.Done()
			for job := range p.jobs { // exits when jobs is closed and drained
				job()
			}
		}()
	}
	return p
}

// Submit enqueues job without blocking.
func (p *Pool) Submit(job func()) error {
	p.mu.Lock()
	defer p.mu.Unlock()
	if p.closed {
		return ErrShuttingDown
	}
	select {
	case p.jobs <- job:
		return nil
	default:
		return ErrQueueFull // backpressure: let the caller decide (429, retry, drop)
	}
}

// Stop stops accepting work and waits for queued jobs, up to ctx's deadline.
func (p *Pool) Stop(ctx context.Context) error {
	p.mu.Lock()
	if !p.closed {
		p.closed = true
		close(p.jobs)
	}
	p.mu.Unlock()

	done := make(chan struct{})
	go func() {
		p.wg.Wait()
		close(done)
	}()
	select {
	case <-done:
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}

func main() {
	p := NewPool(2, 10)
	for i := range 3 {
		_ = p.Submit(func() { fmt.Println("job", i) })
	}
	fmt.Println(p.Stop(context.Background()))
}`,
          explain: "Closing the jobs channel is the drain signal: `range` keeps delivering buffered jobs and only ends once the queue is empty, so nothing accepted is lost. The mutex around `closed` + send prevents the classic panic \"send on closed channel\" when `Submit` races with `Stop`. A non-blocking `Submit` gives explicit backpressure instead of letting request goroutines pile up. Jobs still running when the deadline passes are abandoned: that is why real jobs should take a context and why durable work belongs in a queue or an outbox table, not only in memory.",
        },
        {
          id: "run-lifecycle",
          title: "Orchestrate the full shutdown",
          task: "Write `run(ctx, ln, app)`: serve `app.Handler` on `ln` and mark ready (event `serving`); when `ctx` is cancelled: mark not ready (event `not-ready`), `Shutdown` the HTTP server with `app.ShutdownTimeout` (event `http-drained`), stop the workers with the same deadline (event `workers-drained`) and return nil. If serving fails before that (e.g. a closed listener), return the error. In-flight requests must complete.",
          check: "test",
          starter: `package main

import (
	"context"
	"fmt"
	"net"
	"net/http"
	"sync/atomic"
	"time"
)

type App struct {
	Handler         http.Handler
	Ready           *atomic.Bool
	StopWorkers     func(context.Context) error
	Event           func(name string) // records lifecycle events, e.g. for logs
	ShutdownTimeout time.Duration
}

// run serves until ctx is cancelled, then shuts down gracefully.
func run(ctx context.Context, ln net.Listener, app App) error {
	srv := &http.Server{Handler: app.Handler, ReadHeaderTimeout: 5 * time.Second}
	go func() { _ = srv.Serve(ln) }()
	<-ctx.Done()
	return srv.Close() // TODO: abrupt; drain instead, in the right order
}

func main() {
	fmt.Println("run is exercised by the tests")
}`,
          tests: `package main

import (
	"context"
	"io"
	"net"
	"net/http"
	"slices"
	"sync/atomic"
	"testing"
	"time"
)

func TestGracefulSequence(t *testing.T) {
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	started, release := make(chan struct{}), make(chan struct{})
	mux := http.NewServeMux()
	mux.HandleFunc("GET /slow", func(w http.ResponseWriter, _ *http.Request) {
		close(started)
		<-release
		_, _ = io.WriteString(w, "done")
	})

	var ready atomic.Bool
	var events []string
	app := App{
		Handler: mux,
		Ready:   &ready,
		StopWorkers: func(ctx context.Context) error {
			if _, ok := ctx.Deadline(); !ok {
				t.Error("StopWorkers must get a context with a deadline")
			}
			return nil
		},
		Event: func(name string) {
			events = append(events, name)
			if name == "not-ready" {
				if ready.Load() {
					t.Error("Ready must be false before the not-ready event")
				}
				close(release) // let the in-flight request finish only once draining began
			}
		},
		ShutdownTimeout: 5 * time.Second,
	}

	ctx, cancel := context.WithCancel(context.Background())
	runErr := make(chan error, 1)
	go func() { runErr <- run(ctx, ln, app) }()

	client := &http.Client{Timeout: 5 * time.Second}
	slow := make(chan string, 1)
	go func() {
		resp, err := client.Get("http://" + ln.Addr().String() + "/slow")
		if err != nil {
			slow <- "error: " + err.Error()
			return
		}
		defer resp.Body.Close()
		body, _ := io.ReadAll(resp.Body)
		slow <- string(body)
	}()
	<-started
	if !ready.Load() {
		t.Fatal("Ready should be true while serving")
	}

	cancel() // simulated SIGTERM
	if err := <-runErr; err != nil {
		t.Fatalf("run returned %v, want nil", err)
	}
	if got := <-slow; got != "done" {
		t.Fatalf("in-flight request got %q, want done", got)
	}
	want := []string{"serving", "not-ready", "http-drained", "workers-drained"}
	if !slices.Equal(events, want) {
		t.Fatalf("events = %v, want %v", events, want)
	}
}

func TestServeFailure(t *testing.T) {
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	ln.Close() // serving will fail immediately
	var ready atomic.Bool
	app := App{Handler: http.NotFoundHandler(), Ready: &ready,
		StopWorkers: func(context.Context) error { return nil }, Event: func(string) {}, ShutdownTimeout: time.Second}

	done := make(chan error, 1)
	go func() { done <- run(context.Background(), ln, app) }()
	select {
	case err := <-done:
		if err == nil {
			t.Fatal("run must return the serve error")
		}
	case <-time.After(5 * time.Second):
		t.Fatal("run did not return after Serve failed")
	}
}`,
          hints: [
            "Start `srv.Serve(ln)` in a goroutine that sends its error on a buffered channel, then `app.Ready.Store(true)` and `app.Event(\"serving\")`.",
            "`select` on that error channel (serving failed: return it wrapped) and `ctx.Done()` (shutdown requested).",
            "For the deadline use `context.WithTimeout(context.WithoutCancel(ctx), app.ShutdownTimeout)`: deriving from the cancelled `ctx` directly would expire immediately. After `Shutdown`, read the serve channel and accept only `http.ErrServerClosed`.",
          ],
          solution: `package main

import (
	"context"
	"errors"
	"fmt"
	"net"
	"net/http"
	"sync/atomic"
	"time"
)

type App struct {
	Handler         http.Handler
	Ready           *atomic.Bool
	StopWorkers     func(context.Context) error
	Event           func(name string) // records lifecycle events, e.g. for logs
	ShutdownTimeout time.Duration
}

// run serves until ctx is cancelled, then shuts down gracefully.
func run(ctx context.Context, ln net.Listener, app App) error {
	srv := &http.Server{Handler: app.Handler, ReadHeaderTimeout: 5 * time.Second}
	serveErr := make(chan error, 1)
	go func() { serveErr <- srv.Serve(ln) }()
	app.Ready.Store(true)
	app.Event("serving")

	select {
	case err := <-serveErr:
		return fmt.Errorf("serve: %w", err)
	case <-ctx.Done():
	}

	app.Ready.Store(false)
	app.Event("not-ready")

	// ctx is already cancelled: keep its values but not its cancellation.
	shutdownCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), app.ShutdownTimeout)
	defer cancel()

	if err := srv.Shutdown(shutdownCtx); err != nil {
		return fmt.Errorf("http shutdown: %w", err)
	}
	if err := <-serveErr; !errors.Is(err, http.ErrServerClosed) {
		return fmt.Errorf("serve: %w", err)
	}
	app.Event("http-drained")

	if err := app.StopWorkers(shutdownCtx); err != nil {
		return fmt.Errorf("stop workers: %w", err)
	}
	app.Event("workers-drained")
	return nil
}

func main() {
	fmt.Println("run is exercised by the tests")
}`,
          explain: "Order is the whole point: readiness first (stop new traffic), then HTTP (finish requests, which may still enqueue jobs), then workers (finish jobs), then resources. Reversing HTTP and workers would make late requests fail with ErrShuttingDown. `context.WithoutCancel` (Go 1.21) is the subtle part: a deadline derived from the cancelled signal context is already expired, so `Shutdown` would return immediately and drop the in-flight request. Making `run` take a context and a listener instead of reading signals and ports itself is what makes the whole lifecycle testable.",
        },
      ],
      interview: [
        { q: "Walk me through what happens when Kubernetes terminates your pod.", a: "The pod is marked Terminating and removed from Service endpoints asynchronously, while the kubelet runs the preStop hook and sends SIGTERM. Because endpoint removal propagates with a delay, the app should fail readiness and keep serving for a few seconds (or use a preStop sleep), then call Shutdown with a deadline, drain workers, close the DB pool and exit 0, all within terminationGracePeriodSeconds, after which SIGKILL arrives." },
        { q: "What does http.Server.Shutdown not handle for you?", a: "Hijacked connections like WebSockets (use RegisterOnShutdown to signal them), goroutines started by handlers that outlive the request, background workers and consumers, and flushing telemetry. Those need their own WaitGroups, contexts and ordering in your shutdown sequence." },
        { q: "Should readiness check the database?", a: "Usually yes for critical dependencies, with a short timeout and ideally a cached result, so an instance that cannot reach its DB stops receiving traffic. Liveness should not, because failing liveness restarts pods and a shared-dependency outage would restart all of them at once." },
      ],
    },

    // ────────────────────────────────────────────────── middleware-observability
    {
      id: "middleware-observability",
      title: "Middleware, logging & metrics",
      summary: "Compose middleware, propagate request IDs through context, log with slog, recover panics and count requests by route.",
      minutes: 50,
      theory: [
        { type: "p", text: "Middleware in `net/http` is just a function `func(http.Handler) http.Handler`: it receives the next handler and returns a new one that does something before and/or after calling it. Cross-cutting concerns (request IDs, logging, panic recovery, auth, metrics, CORS, rate limits) all take this shape, which is why they compose." },
        { type: "code", label: "the pattern", code: `type Middleware func(http.Handler) http.Handler

func Logger(log *slog.Logger) Middleware {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			start := time.Now()
			rec := &statusRecorder{ResponseWriter: w, status: http.StatusOK}
			next.ServeHTTP(rec, r) // before ↑ / after ↓
			log.InfoContext(r.Context(), "request", "status", rec.status, "duration", time.Since(start))
		})
	}
}` },
        { type: "h", text: "Order matters" },
        { type: "p", text: "The first middleware in the chain is the outermost: it runs first on the way in and last on the way out. A sensible order is: request ID → logging/metrics → panic recovery → auth → rate limit → router. Recovery must sit inside logging so the logger sees the 500 that recovery writes, and request ID must be outermost so every log line carries it." },
        { type: "h", text: "Request-scoped values in context" },
        { type: "list", items: [
          "Use an unexported key type (`type ctxKey struct{}`) so no other package can collide with or read your key, and expose typed accessors (`RequestIDFrom(ctx)`).",
          "Context values are for request-scoped metadata crossing API boundaries (request ID, trace span, authenticated principal), not for optional function parameters or dependencies.",
          "Never trust an incoming `X-Request-ID` blindly: limit length and characters, or attackers inject newlines into your logs.",
        ] },
        { type: "h", text: "Structured logging with log/slog" },
        { type: "p", text: "`log/slog` (Go 1.21) gives leveled, structured logs with key-value attributes. Use `slog.NewJSONHandler` in production (machine-parseable, shipped to Loki/ELK/Datadog) and the text handler locally. `ReplaceAttr` rewrites or drops attributes, which is how you redact secrets, rename keys for your log pipeline, or drop the timestamp to get deterministic output in tests and examples." },
        { type: "code", label: "logger setup", code: `log := slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{
	Level: slog.LevelInfo,
	ReplaceAttr: func(groups []string, a slog.Attr) slog.Attr {
		if a.Key == "password" || a.Key == "authorization" {
			return slog.String(a.Key, "[REDACTED]")
		}
		return a
	},
}))
log.Info("payment captured", "payment_id", id, "amount_paise", amt)
// {"time":"...","level":"INFO","msg":"payment captured","payment_id":"pay_1","amount_paise":125000}` },
        { type: "tip", text: "Label metrics by route pattern (`r.Pattern` from the Go 1.22+ mux, `c.Route().Path` in Fiber), never by raw path: `/orders/1`, `/orders/2`, ... creates one time series per order ID and takes down Prometheus. Same for user IDs and error messages." },
        { type: "p", text: "In production, OpenTelemetry replaces the hand-rolled pieces in this lesson: `otelhttp.NewHandler(mux, \"api\")` creates a span per request, propagates W3C `traceparent` headers to downstream calls, and records RED metrics (rate, errors, duration histograms). Put the trace ID into your slog records (a custom handler reading the span from context) so logs, metrics and traces join on one ID." },
        { type: "warn", text: "A panic in a handler goroutine is recovered by `net/http` itself (it logs and closes the connection), but the client gets an empty reply and you get no structured log or metric. In goroutines you start, an unrecovered panic crashes the whole process. Recover at the edge of every goroutine you own." },
      ],
      example: {
        title: "Request ID + slog access log around a mux",
        code: `package main

import (
	"context"
	"fmt"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"sync/atomic"
	"time"
)

type Middleware func(http.Handler) http.Handler

// Chain wraps h so that mws[0] is the outermost middleware.
func Chain(h http.Handler, mws ...Middleware) http.Handler {
	for i := len(mws) - 1; i >= 0; i-- {
		h = mws[i](h)
	}
	return h
}

type ctxKey struct{}

func RequestIDFrom(ctx context.Context) string {
	id, _ := ctx.Value(ctxKey{}).(string)
	return id
}

func RequestID(newID func() string) Middleware {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			id := newID()
			w.Header().Set("X-Request-ID", id)
			next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), ctxKey{}, id)))
		})
	}
}

// statusRecorder remembers the status code and size the handler wrote.
type statusRecorder struct {
	http.ResponseWriter
	status, bytes int
}

func (s *statusRecorder) WriteHeader(code int) {
	s.status = code
	s.ResponseWriter.WriteHeader(code)
}

func (s *statusRecorder) Write(b []byte) (int, error) {
	n, err := s.ResponseWriter.Write(b)
	s.bytes += n
	return n, err
}

func Logger(log *slog.Logger) Middleware {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			start := time.Now()
			rec := &statusRecorder{ResponseWriter: w, status: http.StatusOK}
			next.ServeHTTP(rec, r)
			log.LogAttrs(r.Context(), slog.LevelInfo, "request",
				slog.String("method", r.Method),
				slog.String("path", r.URL.Path),
				slog.Int("status", rec.status),
				slog.Int("bytes", rec.bytes),
				slog.Duration("duration", time.Since(start)),
				slog.String("request_id", RequestIDFrom(r.Context())),
			)
		})
	}
}

// dropVolatile removes time and duration so this example's output is reproducible.
func dropVolatile(groups []string, a slog.Attr) slog.Attr {
	if len(groups) == 0 && (a.Key == slog.TimeKey || a.Key == "duration") {
		return slog.Attr{}
	}
	return a
}

func main() {
	log := slog.New(slog.NewTextHandler(os.Stdout, &slog.HandlerOptions{ReplaceAttr: dropVolatile}))

	var n atomic.Int64
	newID := func() string { return fmt.Sprintf("req-%04d", n.Add(1)) }

	mux := http.NewServeMux()
	mux.HandleFunc("GET /orders/{id}", func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprintf(w, "order %s", r.PathValue("id"))
	})
	h := Chain(mux, RequestID(newID), Logger(log))

	for _, path := range []string{"/orders/7", "/nope"} {
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, path, nil))
		fmt.Printf("-> %d %q id=%s\\n", rec.Code, rec.Body.String(), rec.Header().Get("X-Request-ID"))
	}
}`,
        output: `level=INFO msg=request method=GET path=/orders/7 status=200 bytes=7 request_id=req-0001
-> 200 "order 7" id=req-0001
level=INFO msg=request method=GET path=/nope status=404 bytes=19 request_id=req-0002
-> 404 "404 page not found\\n" id=req-0002`,
        notes: [
          "`LogAttrs` with typed `slog.String`/`slog.Int` avoids the allocations of the `...any` key-value form, which matters in a middleware that runs on every request.",
          "In production you would keep `time` and `duration` and use the JSON handler; they are dropped here only so the printed output is identical on every run.",
        ],
      },
      challenges: [
        {
          id: "chain-order",
          title: "Get the chain order right",
          task: "`Chain(h, A, B, C)` should make `A` the outermost middleware, so the output reads like the list. The starter wraps in the wrong order. Fix `Chain` only.",
          starter: `package main

import (
	"fmt"
	"net/http"
	"net/http/httptest"
)

type Middleware func(http.Handler) http.Handler

// Chain wraps h so that mws[0] is the outermost middleware.
func Chain(h http.Handler, mws ...Middleware) http.Handler {
	for _, mw := range mws {
		h = mw(h)
	}
	return h
}

func trace(name string) Middleware {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			fmt.Println(name, "before")
			next.ServeHTTP(w, r)
			fmt.Println(name, "after")
		})
	}
}

func main() {
	handler := http.HandlerFunc(func(http.ResponseWriter, *http.Request) { fmt.Println("handler") })
	h := Chain(handler, trace("A"), trace("B"), trace("C"))
	h.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest(http.MethodGet, "/", nil))
}`,
          expected: `A before
B before
C before
handler
C after
B after
A after`,
          hints: [
            "Wrapping makes the most recently applied middleware the outermost one.",
            "So apply them from last to first: `for i := len(mws) - 1; i >= 0; i-- { h = mws[i](h) }`.",
          ],
          solution: `package main

import (
	"fmt"
	"net/http"
	"net/http/httptest"
)

type Middleware func(http.Handler) http.Handler

// Chain wraps h so that mws[0] is the outermost middleware.
func Chain(h http.Handler, mws ...Middleware) http.Handler {
	for i := len(mws) - 1; i >= 0; i-- {
		h = mws[i](h)
	}
	return h
}

func trace(name string) Middleware {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			fmt.Println(name, "before")
			next.ServeHTTP(w, r)
			fmt.Println(name, "after")
		})
	}
}

func main() {
	handler := http.HandlerFunc(func(http.ResponseWriter, *http.Request) { fmt.Println("handler") })
	h := Chain(handler, trace("A"), trace("B"), trace("C"))
	h.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest(http.MethodGet, "/", nil))
}`,
          explain: "Middleware forms an onion: code before `next.ServeHTTP` runs outside-in, code after it runs inside-out. Reading a chain top-to-bottom as \"outermost first\" is the convention of chi's `r.Use`, alice and Fiber's `app.Use`, so a helper that silently reverses it causes real bugs, for example recovery running outside the logger so panics are never logged.",
        },
        {
          id: "request-id",
          title: "Request IDs through context",
          task: "Implement `RequestID(newID)` middleware and `RequestIDFrom(ctx)`. Reuse the incoming `X-Request-ID` header only if it is 1–64 characters of letters, digits, `-`, `_` or `.`; otherwise generate one with `newID`. Store it in the request context under an unexported key type and echo it in the `X-Request-ID` response header. `RequestIDFrom` returns `\"\"` when there is none.",
          check: "test",
          starter: `package main

import (
	"context"
	"fmt"
	"net/http"
)

const headerRequestID = "X-Request-ID"

type Middleware func(http.Handler) http.Handler

func RequestID(newID func() string) Middleware {
	_ = newID
	return func(next http.Handler) http.Handler {
		return next // TODO
	}
}

func RequestIDFrom(ctx context.Context) string {
	_ = ctx
	return "" // TODO
}

func main() {
	fmt.Println(RequestIDFrom(context.Background()) == "")
}`,
          tests: `package main

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func serve(t *testing.T, incoming string) (seenInHandler, responseHeader string) {
	t.Helper()
	n := 0
	newID := func() string { n++; return fmt.Sprintf("gen-%d", n) }
	h := RequestID(newID)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_, _ = io.WriteString(w, RequestIDFrom(r.Context()))
	}))
	req := httptest.NewRequest(http.MethodGet, "/", nil)
	if incoming != "" {
		req.Header.Set(headerRequestID, incoming)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec.Body.String(), rec.Header().Get(headerRequestID)
}

func TestGenerated(t *testing.T) {
	seen, hdr := serve(t, "")
	if seen != "gen-1" || hdr != "gen-1" {
		t.Fatalf("handler saw %q, header %q; want gen-1 for both", seen, hdr)
	}
}

func TestPropagated(t *testing.T) {
	seen, hdr := serve(t, "edge-7f3a_9.b")
	if seen != "edge-7f3a_9.b" || hdr != "edge-7f3a_9.b" {
		t.Fatalf("a valid incoming ID must be reused, got %q / %q", seen, hdr)
	}
}

func TestRejectsUnsafeIDs(t *testing.T) {
	for _, bad := range []string{"bad id", "x\\" level=ERROR msg=pwned", strings.Repeat("a", 65), "semi;colon"} {
		seen, hdr := serve(t, bad)
		if seen != "gen-1" || hdr != "gen-1" {
			t.Errorf("incoming %q: handler saw %q, header %q; want a generated ID", bad, seen, hdr)
		}
	}
}

func TestEmptyContext(t *testing.T) {
	if got := RequestIDFrom(context.Background()); got != "" {
		t.Fatalf("RequestIDFrom(empty) = %q, want empty", got)
	}
	type otherKey struct{}
	ctx := context.WithValue(context.Background(), otherKey{}, "not-mine")
	if got := RequestIDFrom(ctx); got != "" {
		t.Fatalf("RequestIDFrom must only read its own key, got %q", got)
	}
}`,
          hints: [
            "Declare `type ctxKey struct{}`; store with `context.WithValue(r.Context(), ctxKey{}, id)` and read with `id, _ := ctx.Value(ctxKey{}).(string)`.",
            "Write a `validRequestID(s string) bool` that checks `len(s)` is 1–64 and loops over the bytes allowing `a-z`, `A-Z`, `0-9`, `-`, `_`, `.`.",
            "Set the response header before calling `next`, then `next.ServeHTTP(w, r.WithContext(ctx))`.",
          ],
          solution: `package main

import (
	"context"
	"fmt"
	"net/http"
)

const (
	headerRequestID = "X-Request-ID"
	maxRequestIDLen = 64
)

type Middleware func(http.Handler) http.Handler

type ctxKey struct{}

func RequestID(newID func() string) Middleware {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			id := r.Header.Get(headerRequestID)
			if !validRequestID(id) {
				id = newID()
			}
			w.Header().Set(headerRequestID, id)
			ctx := context.WithValue(r.Context(), ctxKey{}, id)
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}

func RequestIDFrom(ctx context.Context) string {
	id, _ := ctx.Value(ctxKey{}).(string)
	return id
}

func validRequestID(s string) bool {
	if len(s) == 0 || len(s) > maxRequestIDLen {
		return false
	}
	for i := 0; i < len(s); i++ {
		c := s[i]
		ok := c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z' || c >= '0' && c <= '9' ||
			c == '-' || c == '_' || c == '.'
		if !ok {
			return false
		}
	}
	return true
}

func main() {
	fmt.Println(RequestIDFrom(context.Background()) == "")
}`,
          explain: "Reusing the caller's ID lets one ID follow a request across the gateway and every service; generating one when it is missing or unsafe keeps logs useful and blocks log injection (a quote or newline in an ID can forge log fields in text logs). The unexported struct key makes collisions impossible, and the two-value type assertion makes `RequestIDFrom` safe on any context. In production `newID` would be a UUIDv7 or ULID built from `crypto/rand`, so IDs are unguessable and time-ordered.",
        },
        {
          id: "recover-log",
          title: "Recover panics with a structured log",
          task: "Implement `Recover(log)` middleware: if the handler panics, log at ERROR with message `panic recovered` and attributes `method`, `path`, `panic` (the value) and `stack` (from `debug.Stack()`), then answer 500 with `{\"error\":{\"code\":\"internal\",\"message\":\"internal error\"}}`. A panic with `http.ErrAbortHandler` is how handlers deliberately abort a response: re-panic it without logging.",
          check: "test",
          starter: `package main

import (
	"encoding/json"
	"log/slog"
	"net/http"
	"os"
)

type Middleware func(http.Handler) http.Handler

func Recover(log *slog.Logger) Middleware {
	_ = log
	return func(next http.Handler) http.Handler {
		return next // TODO
	}
}

func writeInternalError(w http.ResponseWriter) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusInternalServerError)
	_ = json.NewEncoder(w).Encode(map[string]map[string]string{
		"error": {"code": "internal", "message": "internal error"},
	})
}

func main() {
	log := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	_ = Recover(log)
	_ = writeInternalError
}`,
          tests: `package main

import (
	"bytes"
	"errors"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

// testLogger drops time and stack so the log line is deterministic.
func testLogger(buf *bytes.Buffer) *slog.Logger {
	return slog.New(slog.NewTextHandler(buf, &slog.HandlerOptions{
		ReplaceAttr: func(groups []string, a slog.Attr) slog.Attr {
			if a.Key == slog.TimeKey || a.Key == "stack" {
				return slog.Attr{}
			}
			return a
		},
	}))
}

func TestRecoversAndLogs(t *testing.T) {
	var logs bytes.Buffer
	sawStack := false
	inner := slog.New(slog.NewTextHandler(&bytes.Buffer{}, &slog.HandlerOptions{
		ReplaceAttr: func(_ []string, a slog.Attr) slog.Attr {
			if a.Key == "stack" && strings.Contains(a.Value.String(), "goroutine") {
				sawStack = true
			}
			return a
		},
	}))
	boom := http.HandlerFunc(func(http.ResponseWriter, *http.Request) { panic("db exploded") })

	rec := httptest.NewRecorder()
	Recover(testLogger(&logs))(boom).ServeHTTP(rec, httptest.NewRequest(http.MethodPost, "/boom", nil))

	if rec.Code != http.StatusInternalServerError {
		t.Fatalf("status = %d, want 500", rec.Code)
	}
	if body := strings.TrimSpace(rec.Body.String()); body != \`{"error":{"code":"internal","message":"internal error"}}\` {
		t.Fatalf("body = %s", body)
	}
	want := \`level=ERROR msg="panic recovered" method=POST path=/boom panic="db exploded"\` + "\\n"
	if logs.String() != want {
		t.Fatalf("log line:\\n got %q\\nwant %q", logs.String(), want)
	}

	Recover(inner)(boom).ServeHTTP(httptest.NewRecorder(), httptest.NewRequest(http.MethodGet, "/", nil))
	if !sawStack {
		t.Fatal("the log record must include a stack attribute with the goroutine stack")
	}
}

func TestPassThrough(t *testing.T) {
	var logs bytes.Buffer
	ok := http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusAccepted) })
	rec := httptest.NewRecorder()
	Recover(testLogger(&logs))(ok).ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/", nil))
	if rec.Code != http.StatusAccepted || logs.Len() != 0 {
		t.Fatalf("normal request changed: %d, logs %q", rec.Code, logs.String())
	}
}

func TestAbortHandlerIsRepanicked(t *testing.T) {
	var logs bytes.Buffer
	abort := http.HandlerFunc(func(http.ResponseWriter, *http.Request) { panic(http.ErrAbortHandler) })
	defer func() {
		v := recover()
		err, _ := v.(error)
		if !errors.Is(err, http.ErrAbortHandler) {
			t.Fatalf("recovered %v, want http.ErrAbortHandler to propagate", v)
		}
		if logs.Len() != 0 {
			t.Fatalf("ErrAbortHandler must not be logged, got %q", logs.String())
		}
	}()
	Recover(testLogger(&logs))(abort).ServeHTTP(httptest.NewRecorder(), httptest.NewRequest(http.MethodGet, "/", nil))
	t.Fatal("expected a panic")
}`,
          hints: [
            "Inside the returned handler: `defer func() { v := recover(); if v == nil { return }; ... }()` and then `next.ServeHTTP(w, r)`.",
            "`if v == http.ErrAbortHandler { panic(v) }` before logging. The comparison works because it is a sentinel error value.",
            "`log.LogAttrs(r.Context(), slog.LevelError, \"panic recovered\", slog.String(\"method\", r.Method), slog.String(\"path\", r.URL.Path), slog.Any(\"panic\", v), slog.String(\"stack\", string(debug.Stack())))`, then `writeInternalError(w)`.",
          ],
          solution: `package main

import (
	"encoding/json"
	"log/slog"
	"net/http"
	"os"
	"runtime/debug"
)

type Middleware func(http.Handler) http.Handler

func Recover(log *slog.Logger) Middleware {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			defer func() {
				v := recover()
				if v == nil {
					return
				}
				if v == http.ErrAbortHandler {
					panic(v) // deliberate abort: let net/http handle it silently
				}
				log.LogAttrs(r.Context(), slog.LevelError, "panic recovered",
					slog.String("method", r.Method),
					slog.String("path", r.URL.Path),
					slog.Any("panic", v),
					slog.String("stack", string(debug.Stack())),
				)
				writeInternalError(w)
			}()
			next.ServeHTTP(w, r)
		})
	}
}

func writeInternalError(w http.ResponseWriter) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusInternalServerError)
	_ = json.NewEncoder(w).Encode(map[string]map[string]string{
		"error": {"code": "internal", "message": "internal error"},
	})
}

func main() {
	log := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	_ = Recover(log)
}`,
          explain: "`recover` only works in a deferred function of the panicking goroutine, so this middleware protects handlers but not goroutines they spawn. `debug.Stack()` is called inside the deferred function, where the stack still contains the panicking frame, which is what makes it useful. If the handler already wrote headers before panicking, the 500 cannot replace them (you get a superfluous WriteHeader warning); production versions track that with a status recorder. Re-panicking `ErrAbortHandler` preserves the documented contract that it aborts the response without a log.",
        },
        {
          id: "route-metrics",
          title: "Request counters by route pattern",
          task: "Implement `Metrics`: its `Middleware` counts every request by method, route pattern (`r.Pattern`, set by the mux; use `unmatched` when empty) and status code (200 when the handler never calls `WriteHeader`). `Metrics.ServeHTTP` writes one line per series in Prometheus text format, sorted: `http_requests_total{method=\"GET\",route=\"GET /orders/{id}\",status=\"200\"} 2`. It must be safe under concurrent requests.",
          check: "test",
          starter: `package main

import (
	"fmt"
	"net/http"
	"sync"
)

type seriesKey struct {
	method, route string
	status        int
}

type Metrics struct {
	mu     sync.Mutex
	counts map[seriesKey]int
}

func NewMetrics() *Metrics { return &Metrics{counts: make(map[seriesKey]int)} }

// Middleware counts requests. Wrap the mux with it so r.Pattern is known after routing.
func (m *Metrics) Middleware(next http.Handler) http.Handler {
	return next // TODO
}

// ServeHTTP writes the counters in Prometheus text format, one sorted line per series.
func (m *Metrics) ServeHTTP(w http.ResponseWriter, _ *http.Request) {
	fmt.Fprint(w, "") // TODO
}

func main() {
	m := NewMetrics()
	_ = m.Middleware(http.NewServeMux())
}`,
          tests: `package main

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
)

func newApp(m *Metrics) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /orders/{id}", func(w http.ResponseWriter, r *http.Request) {
		if r.PathValue("id") == "0" {
			http.Error(w, "no such order", http.StatusNotFound)
			return
		}
		_, _ = w.Write([]byte("order")) // implicit 200
	})
	mux.HandleFunc("POST /orders", func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusCreated)
	})
	return m.Middleware(mux)
}

func hit(h http.Handler, method, path string) {
	h.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest(method, path, nil))
}

func scrape(m *Metrics) string {
	rec := httptest.NewRecorder()
	m.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/metrics", nil))
	return rec.Body.String()
}

func TestCountsByRoutePattern(t *testing.T) {
	m := NewMetrics()
	app := newApp(m)
	hit(app, "GET", "/orders/1")
	hit(app, "GET", "/orders/2")
	hit(app, "GET", "/orders/0")
	hit(app, "POST", "/orders")
	hit(app, "GET", "/wp-admin/login.php")

	want := strings.Join([]string{
		\`http_requests_total{method="GET",route="GET /orders/{id}",status="200"} 2\`,
		\`http_requests_total{method="GET",route="GET /orders/{id}",status="404"} 1\`,
		\`http_requests_total{method="GET",route="unmatched",status="404"} 1\`,
		\`http_requests_total{method="POST",route="POST /orders",status="201"} 1\`,
	}, "\\n") + "\\n"
	if got := scrape(m); got != want {
		t.Fatalf("metrics:\\n%s\\nwant:\\n%s", got, want)
	}
}

func TestConcurrentRequests(t *testing.T) {
	m := NewMetrics()
	app := newApp(m)
	var wg sync.WaitGroup
	for range 100 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			hit(app, "GET", "/orders/9")
		}()
	}
	wg.Wait()
	want := \`http_requests_total{method="GET",route="GET /orders/{id}",status="200"} 100\` + "\\n"
	if got := scrape(m); got != want {
		t.Fatalf("got %q, want %q", got, want)
	}
}`,
          hints: [
            "Wrap the writer: `type statusRecorder struct { http.ResponseWriter; status int }` with a `WriteHeader` that records the code; start it at `http.StatusOK`.",
            "After `next.ServeHTTP(rec, r)`, read `r.Pattern`: the mux sets it on the same `*http.Request` while routing. Empty means no route matched.",
            "In `ServeHTTP`, build the lines under the lock, `slices.Sort` them, and write each with `fmt.Fprintf(w, \"http_requests_total{method=%q,route=%q,status=\\\"%d\\\"} %d\\n\", ...)`.",
          ],
          solution: `package main

import (
	"fmt"
	"net/http"
	"slices"
	"sync"
)

const unmatchedRoute = "unmatched"

type seriesKey struct {
	method, route string
	status        int
}

type Metrics struct {
	mu     sync.Mutex
	counts map[seriesKey]int
}

func NewMetrics() *Metrics { return &Metrics{counts: make(map[seriesKey]int)} }

type statusRecorder struct {
	http.ResponseWriter
	status int
}

func (s *statusRecorder) WriteHeader(code int) {
	s.status = code
	s.ResponseWriter.WriteHeader(code)
}

// Unwrap lets http.ResponseController reach the underlying writer (Flush, deadlines).
func (s *statusRecorder) Unwrap() http.ResponseWriter { return s.ResponseWriter }

// Middleware counts requests. Wrap the mux with it so r.Pattern is known after routing.
func (m *Metrics) Middleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		rec := &statusRecorder{ResponseWriter: w, status: http.StatusOK}
		next.ServeHTTP(rec, r)

		route := r.Pattern // a bounded label: one value per registered route
		if route == "" {
			route = unmatchedRoute
		}
		m.mu.Lock()
		m.counts[seriesKey{method: r.Method, route: route, status: rec.status}]++
		m.mu.Unlock()
	})
}

// ServeHTTP writes the counters in Prometheus text format, one sorted line per series.
func (m *Metrics) ServeHTTP(w http.ResponseWriter, _ *http.Request) {
	m.mu.Lock()
	lines := make([]string, 0, len(m.counts))
	for k, n := range m.counts {
		lines = append(lines, fmt.Sprintf("http_requests_total{method=%q,route=%q,status=\\"%d\\"} %d",
			k.method, k.route, k.status, n))
	}
	m.mu.Unlock()

	slices.Sort(lines)
	w.Header().Set("Content-Type", "text/plain; version=0.0.4")
	for _, line := range lines {
		fmt.Fprintln(w, line)
	}
}

func main() {
	m := NewMetrics()
	_ = m.Middleware(http.NewServeMux())
}`,
          explain: "The scanner probe for `/wp-admin/login.php` shows why the route label matters: with raw paths every bot request would create a new time series, while patterns keep cardinality equal to the number of routes. Formatting under the lock but sorting and writing outside it keeps the critical section short, so a slow scraper never blocks request handling. In production you would use `prometheus/client_golang` (CounterVec, plus a duration Histogram) or OpenTelemetry metrics; the labelling rules are identical.",
        },
      ],
      interview: [
        { q: "How do you correlate logs across microservices?", a: "Propagate a correlation ID (or better, W3C traceparent via OpenTelemetry) in headers on every inbound and outbound call, store it in the request context, and have the logger add it to every record automatically (a slog handler that reads it from ctx). Then one ID finds every log line, span and error for a request across services." },
        { q: "What should never be a metric label?", a: "Anything unbounded: user or order IDs, raw URL paths, email addresses, error messages, timestamps. Each distinct label combination is a separate time series held in memory by Prometheus; unbounded labels cause cardinality explosions that slow or crash the monitoring system. Use route templates, status classes and a small set of error codes." },
        { q: "Why might your panic-recovery middleware not catch a crash?", a: "recover only works in the same goroutine. A panic in a goroutine started by the handler (fire-and-forget email sending, a background fan-out) crashes the whole process. Every goroutine you start needs its own deferred recover (or use errgroup-like helpers that recover), plus logging and metrics for it." },
      ],
    },

    // ─────────────────────────────────────────────────────── capstone-payments
    {
      id: "capstone-payments",
      title: "Capstone: an idempotent payments API",
      summary: "Money as int64 paise, a double-entry ledger, concurrency-safe balances, idempotency keys and the outbox pattern.",
      minutes: 90,
      theory: [
        { type: "p", text: "Payments combine every hard problem of backend work: exact arithmetic, invariants that must survive concurrency, clients that retry on timeouts, and side effects (emails, webhooks, ledger exports) that must happen exactly once from the user's point of view. This capstone builds the core in four steps: money, ledger, idempotency, API." },
        { type: "h", text: "Money is an integer" },
        { type: "list", items: [
          "Store amounts as `int64` in the minor unit (paise for INR, cents for USD): ₹1,250.75 is `125075`. `int64` holds about ₹92 quadrillion.",
          "Never `float64`: `0.1 + 0.2 != 0.3`, and `int64(0.29 * 100)` is `28`. Errors compound across millions of transactions and reconciliation fails.",
          "Parse decimal strings directly into minor units; never go through `ParseFloat`. In Postgres use `BIGINT` (minor units) or `NUMERIC(19,4)`, never `REAL`/`DOUBLE PRECISION`.",
          "JSON numbers above 2^53 lose precision in JavaScript clients; large-amount APIs often send amounts as strings (`\"amount\":\"1250.75\"`) plus an explicit currency.",
          "Division (splitting a bill, interest, GST) needs an explicit rounding rule and allocation of the remainder paise, so the parts always sum to the whole.",
        ] },
        { type: "h", text: "Double-entry bookkeeping" },
        { type: "p", text: "Instead of mutating one balance, every transaction writes at least two entries (legs) that sum to zero: a debit from one account and a credit to another. Money is never created or destroyed, only moved, so the invariant \"all entries sum to zero\" is checkable at any time, and a balance is just the sum of an account's entries. External money enters through an account allowed to go negative (the bank's settlement account). Balance updates must also be atomic: \"read balance, check, write\" in application code lets two concurrent ₹600 payments from a ₹1,000 balance both pass the check. In one process a mutex around the whole check-and-write fixes it; across replicas, push the check into the database (below)." },
        { type: "code", label: "schema (PostgreSQL)", code: `CREATE TABLE accounts (
  id            TEXT PRIMARY KEY,
  balance_paise BIGINT NOT NULL DEFAULT 0,
  allow_negative BOOLEAN NOT NULL DEFAULT false,
  CHECK (allow_negative OR balance_paise >= 0)   -- the database enforces it too
);
CREATE TABLE entries (
  id           BIGSERIAL PRIMARY KEY,
  tx_id        TEXT   NOT NULL,
  account_id   TEXT   NOT NULL REFERENCES accounts(id),
  amount_paise BIGINT NOT NULL,                  -- negative = debit, positive = credit
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- invariant check: SELECT tx_id FROM entries GROUP BY tx_id HAVING SUM(amount_paise) <> 0;` },
        { type: "code", label: "pgx, inside one transaction (not run)", code: `tag, err := tx.Exec(ctx,
	\`UPDATE accounts SET balance_paise = balance_paise - $1
	  WHERE id = $2 AND (allow_negative OR balance_paise >= $1)\`, amount, from)
if err != nil {
	return err
}
if tag.RowsAffected() == 0 {
	return ErrInsufficientFunds // conditional update: atomic check-and-debit
}
// credit "to", insert both entries, insert the outbox row, then tx.Commit(ctx).
// When locking several rows (SELECT ... FOR UPDATE), lock them in a fixed order
// (e.g. sorted account IDs) so two opposite transfers cannot deadlock.` },
        { type: "h", text: "Idempotency keys" },
        { type: "p", text: "A client sends `POST /payments` and the connection drops before the response arrives. Did the payment happen? The client cannot know, so it must be able to retry safely. With an `Idempotency-Key` header (a UUID the client generates per logical operation), the server stores the response of the first execution and returns that same response, untouched, for every retry with the same key. A different request body under the same key is a client bug and gets 422. Concurrent duplicates must wait for the first execution instead of running twice." },
        { type: "list", items: [
          "Store the key, a fingerprint (hash) of the request, and the final status + body, with a TTL (Stripe keeps them 24 hours).",
          "In Postgres: `INSERT INTO idempotency_keys (key, fingerprint) VALUES ($1,$2) ON CONFLICT DO NOTHING` claims the key atomically; persist the response in the same transaction as the ledger writes, so they can never disagree.",
          "Cache 2xx and deterministic 4xx results; do not cache 5xx or crashes, so a retry after a transient failure really retries.",
        ] },
        { type: "p", text: "After a payment you must publish `payment.succeeded` (Kafka, webhook, email). Publishing inside the request is broken either way: publish then crash before commit → a ghost event; commit then crash before publish → a lost event. The outbox pattern fixes this: insert the event into an `outbox` table in the same transaction as the ledger entries; a separate relay polls it (`SELECT ... FOR UPDATE SKIP LOCKED`), publishes, and marks rows sent. Exactly-once delivery does not exist across a network: what you build is at-least-once delivery plus idempotent processing at every hop (client → API via idempotency keys, API → broker via the outbox, broker → consumer via a dedupe table keyed by event ID)." },
        { type: "code", label: "outbox relay (not run)", code: `for {
	tx, _ := pool.Begin(ctx)
	rows, _ := tx.Query(ctx, \`SELECT id, topic, payload FROM outbox
	    WHERE sent_at IS NULL ORDER BY id LIMIT 100 FOR UPDATE SKIP LOCKED\`)
	for _, ev := range scan(rows) {
		if err := publisher.Publish(ctx, ev.Topic, ev.ID, ev.Payload); err != nil {
			break // retry on the next tick; consumers dedupe by ev.ID
		}
		tx.Exec(ctx, \`UPDATE outbox SET sent_at = now() WHERE id = $1\`, ev.ID)
	}
	tx.Commit(ctx)
	sleep(ctx, time.Second)
}` },
      ],
      example: {
        title: "A double-entry ledger in paise",
        code: `package main

import (
	"fmt"
	"slices"
)

type Entry struct {
	TxID    string
	Account string
	Amount  int64 // paise: negative = debit, positive = credit
}

type Ledger struct {
	balances map[string]int64
	entries  []Entry
}

func leg(account string, amount int64) Entry { return Entry{Account: account, Amount: amount} }

// Post records a transaction only if its legs sum to zero.
func (l *Ledger) Post(txID string, legs ...Entry) error {
	var sum int64
	for _, e := range legs {
		sum += e.Amount
	}
	if sum != 0 {
		return fmt.Errorf("tx %s is unbalanced by %d paise", txID, sum)
	}
	for _, e := range legs {
		e.TxID = txID
		l.entries = append(l.entries, e)
		l.balances[e.Account] += e.Amount
	}
	return nil
}

func rupees(p int64) string {
	sign := ""
	if p < 0 {
		sign, p = "-", -p
	}
	return fmt.Sprintf("%s₹%d.%02d", sign, p/100, p%100)
}

func main() {
	a, b, price := 0.1, 0.2, 0.29
	fmt.Println("float64: 0.1 + 0.2 == 0.3 ->", a+b == 0.3)
	fmt.Println("float64: int64(0.29 * 100) ->", int64(price*100))

	l := &Ledger{balances: map[string]int64{}}
	// ₹1,000.00 arrives from the bank's settlement account.
	_ = l.Post("tx1", leg("bank:settlement", -100_000), leg("wallet:asha", 100_000))
	// Asha pays Ravi ₹250.50 and the platform keeps a ₹2.50 fee.
	_ = l.Post("tx2", leg("wallet:asha", -25_300), leg("wallet:ravi", 25_050), leg("revenue:fees", 250))
	// A buggy transaction is rejected as a whole.
	fmt.Println("tx3:", l.Post("tx3", leg("wallet:asha", -100), leg("wallet:ravi", 99)))

	accounts := make([]string, 0, len(l.balances))
	for acct := range l.balances {
		accounts = append(accounts, acct)
	}
	slices.Sort(accounts)
	var total int64
	for _, acct := range accounts {
		fmt.Printf("%-16s %10s\\n", acct, rupees(l.balances[acct]))
		total += l.balances[acct]
	}
	fmt.Println("entries:", len(l.entries), "| sum of all balances:", total)
}`,
        output: `float64: 0.1 + 0.2 == 0.3 -> false
float64: int64(0.29 * 100) -> 28
tx3: tx tx3 is unbalanced by -1 paise
bank:settlement   -₹1000.00
revenue:fees          ₹2.50
wallet:asha         ₹747.00
wallet:ravi         ₹250.50
entries: 5 | sum of all balances: 0`,
        notes: [
          "The two float lines use variables on purpose: Go evaluates untyped constant expressions exactly, so `0.1 + 0.2 == 0.3` written with literals is true at compile time and hides the problem.",
          "The sum of all balances is always zero in double-entry bookkeeping; a non-zero sum in production means a bug or data corruption, and it is a cheap invariant to alert on.",
          "`fmt` width counts runes, not bytes, so the 3-byte `₹` still lines up. Formatting is the only place paise become rupees: everything else stays an integer.",
        ],
      },
      challenges: [
        {
          id: "parse-paise",
          title: "Step 1: parse and format money without floats",
          task: "Implement `ParsePaise(\"1250.75\")` → `125075` and `FormatPaise(125075)` → `\"1250.75\"` using only integer arithmetic. Accept `digits` or `digits.d` or `digits.dd`; reject empty strings, signs, more than 2 decimals, a trailing or leading dot, exponents, separators and values that overflow int64, wrapping `ErrInvalidAmount`. `FormatPaise` handles negatives (`-5` → `\"-0.05\"`) and the whole int64 range.",
          check: "test",
          starter: `package main

import (
	"errors"
	"fmt"
	"strconv"
)

var ErrInvalidAmount = errors.New("invalid amount")

// ParsePaise converts a decimal rupee string such as "1250.75" into paise.
func ParsePaise(s string) (int64, error) {
	f, err := strconv.ParseFloat(s, 64) // TODO: floats lose paise; parse digits instead
	if err != nil {
		return 0, fmt.Errorf("%w: %q", ErrInvalidAmount, s)
	}
	return int64(f * 100), nil
}

// FormatPaise renders paise as a decimal rupee string such as "1250.75".
func FormatPaise(p int64) string {
	return fmt.Sprintf("%.2f", float64(p)/100) // TODO: integer arithmetic only
}

func main() {
	p, err := ParsePaise("0.29")
	fmt.Println(p, err, FormatPaise(p))
}`,
          tests: `package main

import (
	"errors"
	"math"
	"testing"
)

func TestParsePaise(t *testing.T) {
	ok := map[string]int64{
		"0":                    0,
		"0.29":                 29,
		"1250.75":              125075,
		"1250.7":               125070,
		"19.99":                1999,
		"1000000":              100000000,
		"92233720368547758.07": math.MaxInt64,
		"007.50":               750,
	}
	for in, want := range ok {
		got, err := ParsePaise(in)
		if err != nil || got != want {
			t.Errorf("ParsePaise(%q) = %d, %v; want %d", in, got, err, want)
		}
	}
	bad := []string{"", "-1", "+1", "1.234", ".5", "5.", "1e3", "1,000", "12a", " 1", "92233720368547758.08", "99999999999999999999"}
	for _, in := range bad {
		if got, err := ParsePaise(in); !errors.Is(err, ErrInvalidAmount) {
			t.Errorf("ParsePaise(%q) = %d, %v; want ErrInvalidAmount", in, got, err)
		}
	}
}

func TestFormatPaise(t *testing.T) {
	cases := map[int64]string{
		0:                "0.00",
		5:                "0.05",
		-5:               "-0.05",
		125075:           "1250.75",
		-125000:          "-1250.00",
		9007199254740993: "90071992547409.93", // beyond float64's exact integer range
		math.MaxInt64:    "92233720368547758.07",
		math.MinInt64:    "-92233720368547758.08",
	}
	for in, want := range cases {
		if got := FormatPaise(in); got != want {
			t.Errorf("FormatPaise(%d) = %q, want %q", in, got, want)
		}
	}
}

func TestRoundTrip(t *testing.T) {
	for _, s := range []string{"0.01", "0.10", "1.00", "123456789.99"} {
		p, err := ParsePaise(s)
		if err != nil || FormatPaise(p) != s {
			t.Errorf("round trip %q -> %d -> %q", s, p, FormatPaise(p))
		}
	}
}`,
          hints: [
            "`whole, frac, hasDot := strings.Cut(s, \".\")`. Both parts must be non-empty strings of ASCII digits only (when there is a dot), and `len(frac) <= 2`. Pad `frac` to 2 digits with `\"0\"`.",
            "Parse `whole` with `strconv.ParseInt(whole, 10, 64)` (it reports overflow), then guard `rupees > (math.MaxInt64 - fracPaise) / 100` before computing `rupees*100 + fracPaise`.",
            "For formatting convert to `uint64` magnitude first: `u := uint64(p); if p < 0 { u = -u }` handles `math.MinInt64`, whose negation does not fit in int64. Then `fmt.Sprintf(\"%s%d.%02d\", sign, u/100, u%100)`.",
          ],
          solution: `package main

import (
	"errors"
	"fmt"
	"math"
	"strconv"
	"strings"
)

var ErrInvalidAmount = errors.New("invalid amount")

const paisePerRupee = 100

// ParsePaise converts a decimal rupee string such as "1250.75" into paise.
func ParsePaise(s string) (int64, error) {
	whole, frac, hasDot := strings.Cut(s, ".")
	if !isDigits(whole) || (hasDot && (!isDigits(frac) || len(frac) > 2)) {
		return 0, invalidAmount(s)
	}
	frac += strings.Repeat("0", 2-len(frac))

	rupees, err := strconv.ParseInt(whole, 10, 64)
	if err != nil {
		return 0, invalidAmount(s) // overflow
	}
	fracPaise, err := strconv.ParseInt(frac, 10, 64)
	if err != nil {
		return 0, invalidAmount(s)
	}
	if rupees > (math.MaxInt64-fracPaise)/paisePerRupee {
		return 0, invalidAmount(s) // rupees*100 + fracPaise would overflow
	}
	return rupees*paisePerRupee + fracPaise, nil
}

func invalidAmount(s string) error { return fmt.Errorf("%w: %q", ErrInvalidAmount, s) }

func isDigits(s string) bool {
	if s == "" {
		return false
	}
	for i := 0; i < len(s); i++ {
		if s[i] < '0' || s[i] > '9' {
			return false
		}
	}
	return true
}

// FormatPaise renders paise as a decimal rupee string such as "1250.75".
func FormatPaise(p int64) string {
	sign := ""
	u := uint64(p)
	if p < 0 {
		sign = "-"
		u = -u // two's complement magnitude; correct even for math.MinInt64
	}
	return fmt.Sprintf("%s%d.%02d", sign, u/paisePerRupee, u%paisePerRupee)
}

func main() {
	p, err := ParsePaise("0.29")
	fmt.Println(p, err, FormatPaise(p))
}`,
          explain: "`0.29` has no exact binary representation, so `0.29 * 100` is `28.999999999999996` and truncation silently loses a paisa: that is the starter's bug. Parsing the digits keeps the value exact. The overflow guard is written as a division so the check itself cannot overflow. `uint64` negation handles `math.MinInt64`, whose magnitude does not fit in `int64`. Strictness is deliberate: in a payments API, `\"1,000\"` or `\"1e3\"` is far more likely a client bug than intent, and rejecting it is cheaper than a refund.",
        },
        {
          id: "ledger-transfer",
          title: "Step 2: a concurrency-safe double-entry transfer",
          task: "Fix `Transfer`. It must: reject non-positive amounts (`ErrInvalidAmount`), same-account transfers (`ErrSameAccount`) and unknown accounts (`ErrUnknownAccount`, wrapped); refuse to take an account below zero unless it allows overdraft (`ErrInsufficientFunds`); and write two balancing entries. Check and write must be one atomic step: the test fires 100 concurrent payments at an account that can afford exactly 50.",
          check: "test",
          starter: `package main

import (
	"errors"
	"fmt"
	"sync"
)

var (
	ErrInvalidAmount     = errors.New("amount must be positive")
	ErrSameAccount       = errors.New("cannot transfer to the same account")
	ErrUnknownAccount    = errors.New("unknown account")
	ErrInsufficientFunds = errors.New("insufficient funds")
)

type Entry struct {
	TxID    string
	Account string
	Amount  int64 // paise: negative = debit, positive = credit
}

type Ledger struct {
	mu        sync.Mutex
	balances  map[string]int64
	overdraft map[string]bool // e.g. the bank settlement account may go negative
	entries   []Entry
}

func NewLedger() *Ledger {
	return &Ledger{balances: map[string]int64{}, overdraft: map[string]bool{}}
}

func (l *Ledger) Open(account string, allowNegative bool) {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.balances[account] += 0
	l.overdraft[account] = allowNegative
}

func (l *Ledger) Balance(account string) int64 {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.balances[account]
}

// Transfer moves amount paise from one account to another.
func (l *Ledger) Transfer(txID, from, to string, amount int64) error {
	l.mu.Lock()
	balance := l.balances[from]
	l.mu.Unlock()
	if balance < amount && !l.overdraft[from] {
		return ErrInsufficientFunds
	}

	l.mu.Lock()
	defer l.mu.Unlock()
	l.balances[from] -= amount
	l.balances[to] += amount
	l.entries = append(l.entries, Entry{TxID: txID, Account: from, Amount: -amount}) // TODO: double entry
	return nil
}

// CheckInvariants verifies that every transaction balances and every balance equals its entries.
func (l *Ledger) CheckInvariants() error {
	l.mu.Lock()
	defer l.mu.Unlock()
	perTx := map[string]int64{}
	perAccount := map[string]int64{}
	for _, e := range l.entries {
		perTx[e.TxID] += e.Amount
		perAccount[e.Account] += e.Amount
	}
	for tx, sum := range perTx {
		if sum != 0 {
			return fmt.Errorf("transaction %s is unbalanced by %d", tx, sum)
		}
	}
	for account, balance := range l.balances {
		if perAccount[account] != balance {
			return fmt.Errorf("account %s: balance %d but entries sum to %d", account, balance, perAccount[account])
		}
	}
	return nil
}

func main() {
	l := NewLedger()
	l.Open("bank:settlement", true)
	l.Open("asha", false)
	fmt.Println(l.Transfer("t1", "bank:settlement", "asha", 100_000), l.Balance("asha"))
}`,
          tests: `package main

import (
	"errors"
	"fmt"
	"sync"
	"sync/atomic"
	"testing"
)

func newTestLedger() *Ledger {
	l := NewLedger()
	l.Open("bank:settlement", true)
	l.Open("asha", false)
	l.Open("ravi", false)
	return l
}

func TestTransfer(t *testing.T) {
	l := newTestLedger()
	if err := l.Transfer("t1", "bank:settlement", "asha", 100_000); err != nil {
		t.Fatal(err)
	}
	if err := l.Transfer("t2", "asha", "ravi", 2_550); err != nil {
		t.Fatal(err)
	}
	if a, r, b := l.Balance("asha"), l.Balance("ravi"), l.Balance("bank:settlement"); a != 97_450 || r != 2_550 || b != -100_000 {
		t.Fatalf("balances asha=%d ravi=%d bank=%d", a, r, b)
	}
	if len(l.entries) != 4 {
		t.Fatalf("%d entries, want 4 (two legs per transfer)", len(l.entries))
	}
	if err := l.CheckInvariants(); err != nil {
		t.Fatal(err)
	}
}

func TestRejections(t *testing.T) {
	l := newTestLedger()
	cases := []struct {
		from, to string
		amount   int64
		want     error
	}{
		{"asha", "ravi", 0, ErrInvalidAmount},
		{"asha", "ravi", -500, ErrInvalidAmount},
		{"asha", "asha", 100, ErrSameAccount},
		{"asha", "nobody", 100, ErrUnknownAccount},
		{"nobody", "asha", 100, ErrUnknownAccount},
		{"asha", "ravi", 1, ErrInsufficientFunds},
	}
	for _, c := range cases {
		if err := l.Transfer("tx", c.from, c.to, c.amount); !errors.Is(err, c.want) {
			t.Errorf("Transfer(%s -> %s, %d) = %v, want %v", c.from, c.to, c.amount, err, c.want)
		}
	}
	if len(l.entries) != 0 || l.Balance("asha") != 0 || l.Balance("ravi") != 0 {
		t.Fatalf("rejected transfers must not change anything: entries=%d", len(l.entries))
	}
	if _, exists := l.balances["nobody"]; exists {
		t.Fatal("an unknown account must not be created as a side effect")
	}
}

func TestConcurrentPaymentsNeverOverdraw(t *testing.T) {
	l := newTestLedger()
	if err := l.Transfer("fund", "bank:settlement", "asha", 50_000); err != nil { // ₹500
		t.Fatal(err)
	}
	var ok atomic.Int32
	var wg sync.WaitGroup
	for i := range 100 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if l.Transfer(fmt.Sprintf("p%d", i), "asha", "ravi", 1_000) == nil { // ₹10 each
				ok.Add(1)
			}
		}()
	}
	wg.Wait()
	if n := ok.Load(); n != 50 {
		t.Fatalf("%d payments succeeded, want exactly 50", n)
	}
	if a, r := l.Balance("asha"), l.Balance("ravi"); a != 0 || r != 50_000 {
		t.Fatalf("asha=%d ravi=%d, want 0 and 50000", a, r)
	}
	if err := l.CheckInvariants(); err != nil {
		t.Fatal(err)
	}
}`,
          hints: [
            "Validate the arguments that need no state (amount, same account) before taking the lock.",
            "Take the lock once and hold it across: both accounts exist (`_, ok := l.balances[from]`), the funds check, both balance updates and the append. Reading the balance under one lock and writing under another is exactly the double-spend race.",
            "Append both legs: `Entry{txID, from, -amount}` and `Entry{txID, to, amount}`. Wrap unknown accounts as `fmt.Errorf(\"%w: %s\", ErrUnknownAccount, from)`.",
          ],
          solution: `package main

import (
	"errors"
	"fmt"
	"math"
	"sync"
)

var (
	ErrInvalidAmount     = errors.New("amount must be positive")
	ErrSameAccount       = errors.New("cannot transfer to the same account")
	ErrUnknownAccount    = errors.New("unknown account")
	ErrInsufficientFunds = errors.New("insufficient funds")
)

type Entry struct {
	TxID    string
	Account string
	Amount  int64 // paise: negative = debit, positive = credit
}

type Ledger struct {
	mu        sync.Mutex
	balances  map[string]int64
	overdraft map[string]bool // e.g. the bank settlement account may go negative
	entries   []Entry
}

func NewLedger() *Ledger {
	return &Ledger{balances: map[string]int64{}, overdraft: map[string]bool{}}
}

func (l *Ledger) Open(account string, allowNegative bool) {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.balances[account] += 0
	l.overdraft[account] = allowNegative
}

func (l *Ledger) Balance(account string) int64 {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.balances[account]
}

// Transfer moves amount paise from one account to another as one atomic,
// balanced transaction.
func (l *Ledger) Transfer(txID, from, to string, amount int64) error {
	if amount <= 0 {
		return ErrInvalidAmount
	}
	if from == to {
		return ErrSameAccount
	}

	l.mu.Lock()
	defer l.mu.Unlock()
	fromBalance, ok := l.balances[from]
	if !ok {
		return fmt.Errorf("%w: %s", ErrUnknownAccount, from)
	}
	toBalance, ok := l.balances[to]
	if !ok {
		return fmt.Errorf("%w: %s", ErrUnknownAccount, to)
	}
	if fromBalance < amount && !l.overdraft[from] {
		return ErrInsufficientFunds
	}
	if toBalance > math.MaxInt64-amount {
		return fmt.Errorf("%w: credit would overflow %s", ErrInvalidAmount, to)
	}

	l.balances[from] = fromBalance - amount
	l.balances[to] = toBalance + amount
	l.entries = append(l.entries,
		Entry{TxID: txID, Account: from, Amount: -amount},
		Entry{TxID: txID, Account: to, Amount: amount},
	)
	return nil
}

// CheckInvariants verifies that every transaction balances and every balance equals its entries.
func (l *Ledger) CheckInvariants() error {
	l.mu.Lock()
	defer l.mu.Unlock()
	perTx := map[string]int64{}
	perAccount := map[string]int64{}
	for _, e := range l.entries {
		perTx[e.TxID] += e.Amount
		perAccount[e.Account] += e.Amount
	}
	for tx, sum := range perTx {
		if sum != 0 {
			return fmt.Errorf("transaction %s is unbalanced by %d", tx, sum)
		}
	}
	for account, balance := range l.balances {
		if perAccount[account] != balance {
			return fmt.Errorf("account %s: balance %d but entries sum to %d", account, balance, perAccount[account])
		}
	}
	return nil
}

func main() {
	l := NewLedger()
	l.Open("bank:settlement", true)
	l.Open("asha", false)
	fmt.Println(l.Transfer("t1", "bank:settlement", "asha", 100_000), l.Balance("asha"))
}`,
          explain: "The starter has the two classic payment bugs. Single-entry: the credit leg is missing, so money vanishes and `CheckInvariants` catches it. Time-of-check/time-of-use: the balance is read under one lock and written under another, so concurrent payments all pass the check and the account is overdrawn. Holding one lock across check and write is the in-process equivalent of the conditional `UPDATE ... WHERE balance >= $1` or `SELECT ... FOR UPDATE` in Postgres. All validation happens before any mutation, so a rejected transfer leaves no trace: the in-memory version of a rolled-back transaction.",
        },
        {
          id: "idempotency-store",
          title: "Step 3: idempotency keys",
          task: "Implement `IdemStore.Do(key, fingerprint, fn)`. The first call for a key runs `fn` and stores its response. Later calls with the same key and fingerprint return the stored response with `replayed=true` without running `fn`; concurrent duplicates wait for the first execution. The same key with a different fingerprint returns `ErrKeyReused`. Responses with status 5xx (or a panic in `fn`) are not stored, so a retry runs again.",
          check: "test",
          starter: `package main

import (
	"errors"
	"fmt"
)

var ErrKeyReused = errors.New("idempotency key reused with a different request")

type Response struct {
	Status int
	Body   []byte
}

type IdemStore struct {
	// TODO: a mutex and a map of key -> entry (fingerprint, done channel, response)
}

func NewIdemStore() *IdemStore { return &IdemStore{} }

// Do runs fn at most once per key and replays its stored response for retries.
func (s *IdemStore) Do(key, fingerprint string, fn func() Response) (resp Response, replayed bool, err error) {
	_, _ = key, fingerprint
	return fn(), false, nil // TODO
}

func main() {
	s := NewIdemStore()
	fn := func() Response { return Response{Status: 201, Body: []byte("created")} }
	fmt.Println(s.Do("k", "fp", fn))
	fmt.Println(s.Do("k", "fp", fn))
}`,
          tests: `package main

import (
	"errors"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func TestReplay(t *testing.T) {
	s := NewIdemStore()
	calls := 0
	fn := func() Response { calls++; return Response{Status: 201, Body: []byte(\`{"id":"pay_1"}\`)} }

	r1, rep1, err := s.Do("k1", "fp-a", fn)
	if err != nil || rep1 || r1.Status != 201 {
		t.Fatalf("first call: %+v replayed=%v err=%v", r1, rep1, err)
	}
	r2, rep2, err := s.Do("k1", "fp-a", fn)
	if err != nil || !rep2 || string(r2.Body) != string(r1.Body) || r2.Status != 201 {
		t.Fatalf("retry: %+v replayed=%v err=%v", r2, rep2, err)
	}
	if _, _, err := s.Do("k1", "fp-b", fn); !errors.Is(err, ErrKeyReused) {
		t.Fatalf("different request under the same key: err = %v, want ErrKeyReused", err)
	}
	if calls != 1 {
		t.Fatalf("fn ran %d times for one key, want 1", calls)
	}
	if _, rep, _ := s.Do("k2", "fp-a", fn); rep || calls != 2 {
		t.Fatalf("a new key must execute: replayed=%v calls=%d", rep, calls)
	}
}

func TestConcurrentDuplicatesWait(t *testing.T) {
	s := NewIdemStore()
	var calls, fresh atomic.Int32
	fn := func() Response {
		calls.Add(1)
		time.Sleep(20 * time.Millisecond) // a slow payment provider
		return Response{Status: 201, Body: []byte("pay_1")}
	}
	start := make(chan struct{})
	bodies := make([]string, 20)
	var wg sync.WaitGroup
	for i := range bodies {
		wg.Add(1)
		go func() {
			defer wg.Done()
			<-start
			resp, replayed, err := s.Do("same-key", "fp", fn)
			if err != nil {
				t.Errorf("Do: %v", err)
			}
			if !replayed {
				fresh.Add(1)
			}
			bodies[i] = string(resp.Body)
		}()
	}
	close(start)
	wg.Wait()
	if calls.Load() != 1 || fresh.Load() != 1 {
		t.Fatalf("fn ran %d times, %d callers saw a fresh result; want 1 and 1", calls.Load(), fresh.Load())
	}
	for i, b := range bodies {
		if b != "pay_1" {
			t.Fatalf("caller %d got %q", i, b)
		}
	}
}

func TestServerErrorsAreNotStored(t *testing.T) {
	s := NewIdemStore()
	statuses := []int{503, 201}
	calls := 0
	fn := func() Response { st := statuses[calls]; calls++; return Response{Status: st} }

	if r, _, _ := s.Do("k", "fp", fn); r.Status != 503 {
		t.Fatalf("first = %d", r.Status)
	}
	if r, rep, _ := s.Do("k", "fp", fn); r.Status != 201 || rep {
		t.Fatalf("retry after 503 must execute again: %d replayed=%v", r.Status, rep)
	}
	if r, rep, _ := s.Do("k", "fp", fn); r.Status != 201 || !rep {
		t.Fatalf("third call must replay the 201: %d replayed=%v", r.Status, rep)
	}
}

func TestPanicReleasesKey(t *testing.T) {
	s := NewIdemStore()
	func() {
		defer func() { _ = recover() }()
		_, _, _ = s.Do("k", "fp", func() Response { panic("provider SDK bug") })
	}()
	done := make(chan Response, 1)
	go func() {
		r, _, _ := s.Do("k", "fp", func() Response { return Response{Status: 201} })
		done <- r
	}()
	select {
	case r := <-done:
		if r.Status != 201 {
			t.Fatalf("retry after panic = %d, want a fresh 201", r.Status)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("retry after a panic blocked forever: the key was never released")
	}
}`,
          hints: [
            "Entry: `type idemEntry struct { fingerprint string; done chan struct{}; resp Response }`. Under the lock, if the key exists, unlock and either return `ErrKeyReused` or wait on `<-e.done` and return `e.resp, true, nil`.",
            "Otherwise insert a new entry, unlock, and run `fn` outside the lock: holding a mutex during a slow payment call would serialise every request.",
            "Use a `defer` that runs even if `fn` panics: if the response is not cacheable (`Status == 0 || Status >= 500`), delete the key under the lock; then `close(e.done)` so waiters wake up.",
          ],
          solution: `package main

import (
	"errors"
	"fmt"
	"sync"
)

var ErrKeyReused = errors.New("idempotency key reused with a different request")

type Response struct {
	Status int
	Body   []byte
}

type idemEntry struct {
	fingerprint string
	done        chan struct{} // closed once resp is final
	resp        Response
}

type IdemStore struct {
	mu      sync.Mutex
	entries map[string]*idemEntry
}

func NewIdemStore() *IdemStore { return &IdemStore{entries: make(map[string]*idemEntry)} }

// cacheable reports whether a response may be replayed: deterministic outcomes only.
func cacheable(r Response) bool { return r.Status != 0 && r.Status < 500 }

// Do runs fn at most once per key and replays its stored response for retries.
func (s *IdemStore) Do(key, fingerprint string, fn func() Response) (resp Response, replayed bool, err error) {
	s.mu.Lock()
	if e, ok := s.entries[key]; ok {
		s.mu.Unlock()
		if e.fingerprint != fingerprint {
			return Response{}, false, ErrKeyReused
		}
		<-e.done // wait for an in-flight first execution
		return e.resp, true, nil
	}
	e := &idemEntry{fingerprint: fingerprint, done: make(chan struct{})}
	s.entries[key] = e
	s.mu.Unlock()

	defer func() {
		if !cacheable(e.resp) { // 5xx or panic: forget the key so a retry runs again
			s.mu.Lock()
			delete(s.entries, key)
			s.mu.Unlock()
		}
		close(e.done)
	}()
	e.resp = fn() // outside the lock: other keys proceed in parallel
	return e.resp, false, nil
}

func main() {
	s := NewIdemStore()
	fn := func() Response { return Response{Status: 201, Body: []byte("created")} }
	fmt.Println(s.Do("k", "fp", fn))
	fmt.Println(s.Do("k", "fp", fn))
}`,
          explain: "This is single-flight plus a result cache. The `done` channel solves the hardest case, two identical requests arriving together (a double-click, or a client that retries on timeout while the first attempt is still running): only one executes, the other waits and replays. Writing `e.resp` before `close(e.done)` and reading it after `<-e.done` is race-free because closing a channel happens-before a receive that observes it. The fingerprint check catches clients that reuse keys across different operations, which would otherwise replay the wrong payment. In production this state lives in Postgres or Redis with a 24h TTL, since in-memory state disappears on deploy and is not shared between replicas.",
        },
        {
          id: "payments-api",
          title: "Step 4: POST /payments end to end",
          task: "Wire it together in `createPayment`. Require an `Idempotency-Key` header of 1–64 characters (else 400 `missing_idempotency_key`). Read the body (max 1 MiB), fingerprint it, and inside `idem.Do` decode it strictly (400 `invalid_json`), call `ledger.Transfer` with a new payment ID and map errors to 422 `invalid_payment`, `unknown_account` or `insufficient_funds`. Success is 201 with the payment JSON. Key reuse with a different body is 422 `idempotency_key_reused`. Replayed responses are byte-identical and carry `Idempotent-Replayed: true`.",
          check: "test",
          starter: `package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"net/http"
	"sync"
)

// ───── ledger (step 2) ─────

var (
	ErrInvalidAmount     = errors.New("amount must be positive")
	ErrSameAccount       = errors.New("cannot transfer to the same account")
	ErrUnknownAccount    = errors.New("unknown account")
	ErrInsufficientFunds = errors.New("insufficient funds")
)

type Entry struct {
	TxID, Account string
	Amount        int64
}

type Ledger struct {
	mu        sync.Mutex
	balances  map[string]int64
	overdraft map[string]bool
	entries   []Entry
}

func NewLedger() *Ledger { return &Ledger{balances: map[string]int64{}, overdraft: map[string]bool{}} }

func (l *Ledger) Open(account string, allowNegative bool) {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.balances[account] += 0
	l.overdraft[account] = allowNegative
}

func (l *Ledger) Balance(account string) int64 {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.balances[account]
}

func (l *Ledger) Transfer(txID, from, to string, amount int64) error {
	if amount <= 0 {
		return ErrInvalidAmount
	}
	if from == to {
		return ErrSameAccount
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	fromBal, okFrom := l.balances[from]
	toBal, okTo := l.balances[to]
	if !okFrom || !okTo {
		return ErrUnknownAccount
	}
	if fromBal < amount && !l.overdraft[from] {
		return ErrInsufficientFunds
	}
	if toBal > math.MaxInt64-amount {
		return ErrInvalidAmount
	}
	l.balances[from], l.balances[to] = fromBal-amount, toBal+amount
	l.entries = append(l.entries, Entry{txID, from, -amount}, Entry{txID, to, amount})
	return nil
}

// ───── idempotency (step 3) ─────

var ErrKeyReused = errors.New("idempotency key reused with a different request")

type Response struct {
	Status int
	Body   []byte
}

type idemEntry struct {
	fingerprint string
	done        chan struct{}
	resp        Response
}

type IdemStore struct {
	mu      sync.Mutex
	entries map[string]*idemEntry
}

func NewIdemStore() *IdemStore { return &IdemStore{entries: map[string]*idemEntry{}} }

func (s *IdemStore) Do(key, fingerprint string, fn func() Response) (Response, bool, error) {
	s.mu.Lock()
	if e, ok := s.entries[key]; ok {
		s.mu.Unlock()
		if e.fingerprint != fingerprint {
			return Response{}, false, ErrKeyReused
		}
		<-e.done
		return e.resp, true, nil
	}
	e := &idemEntry{fingerprint: fingerprint, done: make(chan struct{})}
	s.entries[key] = e
	s.mu.Unlock()
	defer func() {
		if e.resp.Status == 0 || e.resp.Status >= 500 {
			s.mu.Lock()
			delete(s.entries, key)
			s.mu.Unlock()
		}
		close(e.done)
	}()
	e.resp = fn()
	return e.resp, false, nil
}

// ───── HTTP (step 4) ─────

const (
	headerIdempotencyKey = "Idempotency-Key"
	headerReplayed       = "Idempotent-Replayed"
	maxKeyLength         = 64
	maxBodyBytes         = 1 << 20
)

type API struct {
	ledger *Ledger
	idem   *IdemStore
	newID  func() string
}

func (a *API) Routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /payments", a.createPayment)
	return mux
}

type paymentRequest struct {
	From        string \`json:"from"\`
	To          string \`json:"to"\`
	AmountPaise int64  \`json:"amount_paise"\`
}

type payment struct {
	ID          string \`json:"id"\`
	From        string \`json:"from"\`
	To          string \`json:"to"\`
	AmountPaise int64  \`json:"amount_paise"\`
	Status      string \`json:"status"\`
}

func (a *API) createPayment(w http.ResponseWriter, r *http.Request) {
	// TODO: key check, read + fingerprint body, idem.Do(... decode, Transfer, map errors ...), write.
	writeResponse(w, errorResponse(http.StatusNotImplemented, "todo"), false)
}

func jsonResponse(status int, v any) Response {
	body, err := json.Marshal(v)
	if err != nil {
		return Response{Status: http.StatusInternalServerError, Body: []byte(\`{"error":{"code":"internal"}}\`)}
	}
	return Response{Status: status, Body: body}
}

func errorResponse(status int, code string) Response {
	return jsonResponse(status, map[string]map[string]string{"error": {"code": code}})
}

func writeResponse(w http.ResponseWriter, resp Response, replayed bool) {
	w.Header().Set("Content-Type", "application/json")
	if replayed {
		w.Header().Set(headerReplayed, "true")
	}
	w.WriteHeader(resp.Status)
	_, _ = w.Write(resp.Body)
}

// fingerprint identifies a request so a key cannot be reused for a different one.
func fingerprint(r *http.Request, body []byte) string {
	h := sha256.New()
	h.Write([]byte(r.Method + " " + r.URL.Path + "\\n"))
	h.Write(body)
	return hex.EncodeToString(h.Sum(nil))
}

func main() {
	api := &API{ledger: NewLedger(), idem: NewIdemStore(), newID: func() string { return "pay_1" }}
	_ = api.Routes()
	fmt.Println("POST /payments is exercised by the tests")
}`,
          tests: `package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
)

func newTestAPI(t *testing.T) (http.Handler, *Ledger) {
	t.Helper()
	l := NewLedger()
	l.Open("bank:settlement", true)
	l.Open("asha", false)
	l.Open("ravi", false)
	if err := l.Transfer("seed", "bank:settlement", "asha", 100_000); err != nil {
		t.Fatal(err)
	}
	var n atomic.Int64
	api := &API{ledger: l, idem: NewIdemStore(), newID: func() string { return fmt.Sprintf("pay_%d", n.Add(1)) }}
	return api.Routes(), l
}

func pay(h http.Handler, key, body string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(http.MethodPost, "/payments", strings.NewReader(body))
	if key != "" {
		req.Header.Set("Idempotency-Key", key)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

func code(rec *httptest.ResponseRecorder) string {
	var env struct {
		Error struct{ Code string } \`json:"error"\`
	}
	_ = json.Unmarshal(rec.Body.Bytes(), &env)
	return env.Error.Code
}

const payRavi = \`{"from":"asha","to":"ravi","amount_paise":2550}\`

func TestCreateAndReplay(t *testing.T) {
	h, l := newTestAPI(t)
	first := pay(h, "key-1", payRavi)
	want := \`{"id":"pay_1","from":"asha","to":"ravi","amount_paise":2550,"status":"succeeded"}\`
	if first.Code != http.StatusCreated || first.Body.String() != want {
		t.Fatalf("first: %d %s", first.Code, first.Body)
	}
	if first.Header().Get("Idempotent-Replayed") != "" {
		t.Fatal("a fresh response must not be marked as replayed")
	}
	retry := pay(h, "key-1", payRavi)
	if retry.Code != http.StatusCreated || retry.Body.String() != want || retry.Header().Get("Idempotent-Replayed") != "true" {
		t.Fatalf("retry: %d %s replayed=%q", retry.Code, retry.Body, retry.Header().Get("Idempotent-Replayed"))
	}
	if a, r := l.Balance("asha"), l.Balance("ravi"); a != 97_450 || r != 2_550 {
		t.Fatalf("money moved more than once: asha=%d ravi=%d", a, r)
	}
}

func TestKeyRules(t *testing.T) {
	h, l := newTestAPI(t)
	if rec := pay(h, "", payRavi); rec.Code != 400 || code(rec) != "missing_idempotency_key" {
		t.Fatalf("no key: %d %s", rec.Code, rec.Body)
	}
	if rec := pay(h, strings.Repeat("k", 65), payRavi); rec.Code != 400 || code(rec) != "missing_idempotency_key" {
		t.Fatalf("65-char key: %d %s", rec.Code, rec.Body)
	}
	pay(h, "key-2", payRavi)
	other := \`{"from":"asha","to":"ravi","amount_paise":9999}\`
	if rec := pay(h, "key-2", other); rec.Code != 422 || code(rec) != "idempotency_key_reused" {
		t.Fatalf("reused key: %d %s", rec.Code, rec.Body)
	}
	if l.Balance("ravi") != 2_550 {
		t.Fatalf("a rejected reuse must not move money: ravi=%d", l.Balance("ravi"))
	}
}

func TestBusinessErrors(t *testing.T) {
	h, _ := newTestAPI(t)
	cases := []struct {
		body   string
		status int
		code   string
	}{
		{\`{"from":"asha","to":"ravi","amount_paise":99999999}\`, 422, "insufficient_funds"},
		{\`{"from":"asha","to":"mallory","amount_paise":100}\`, 422, "unknown_account"},
		{\`{"from":"asha","to":"asha","amount_paise":100}\`, 422, "invalid_payment"},
		{\`{"from":"asha","to":"ravi","amount_paise":-100}\`, 422, "invalid_payment"},
		{\`{"from":"asha","to":"ravi","amount":100}\`, 400, "invalid_json"},
		{\`{"from":"asha","to":"ravi","amount_paise":12.5}\`, 400, "invalid_json"},
	}
	for i, c := range cases {
		key := fmt.Sprintf("biz-%d", i)
		rec := pay(h, key, c.body)
		if rec.Code != c.status || code(rec) != c.code {
			t.Errorf("%s: got %d %q, want %d %q", c.body, rec.Code, code(rec), c.status, c.code)
		}
		again := pay(h, key, c.body)
		if again.Code != c.status || again.Header().Get("Idempotent-Replayed") != "true" {
			t.Errorf("%s: a deterministic 4xx must be replayed, got %d replayed=%q", c.body, again.Code, again.Header().Get("Idempotent-Replayed"))
		}
	}
}

func TestConcurrentDoubleClick(t *testing.T) {
	h, l := newTestAPI(t)
	var fresh atomic.Int32
	var wg sync.WaitGroup
	for range 10 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			rec := pay(h, "double-click", payRavi)
			if rec.Code != http.StatusCreated {
				t.Errorf("status %d", rec.Code)
			}
			if rec.Header().Get("Idempotent-Replayed") == "" {
				fresh.Add(1)
			}
		}()
	}
	wg.Wait()
	if fresh.Load() != 1 || l.Balance("ravi") != 2_550 {
		t.Fatalf("fresh executions=%d ravi=%d; want exactly one payment", fresh.Load(), l.Balance("ravi"))
	}
}`,
          hints: [
            "Key check first; then `body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxBodyBytes))`. The fingerprint must be computed from the raw bytes before decoding.",
            "Put decode + transfer in a method `execute(body []byte) Response`: `dec := json.NewDecoder(bytes.NewReader(body)); dec.DisallowUnknownFields()`. A float like `12.5` fails to decode into `int64`, which is what you want.",
            "Map with `switch { case errors.Is(err, ErrInsufficientFunds): ... }`. Call `a.idem.Do(key, fp, func() Response { return a.execute(body) })`; on `ErrKeyReused` write 422, otherwise `writeResponse(w, resp, replayed)`.",
          ],
          solution: `package main

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math"
	"net/http"
	"sync"
)

// ───── ledger (step 2) ─────

var (
	ErrInvalidAmount     = errors.New("amount must be positive")
	ErrSameAccount       = errors.New("cannot transfer to the same account")
	ErrUnknownAccount    = errors.New("unknown account")
	ErrInsufficientFunds = errors.New("insufficient funds")
)

type Entry struct {
	TxID, Account string
	Amount        int64
}

type Ledger struct {
	mu        sync.Mutex
	balances  map[string]int64
	overdraft map[string]bool
	entries   []Entry
}

func NewLedger() *Ledger { return &Ledger{balances: map[string]int64{}, overdraft: map[string]bool{}} }

func (l *Ledger) Open(account string, allowNegative bool) {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.balances[account] += 0
	l.overdraft[account] = allowNegative
}

func (l *Ledger) Balance(account string) int64 {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.balances[account]
}

func (l *Ledger) Transfer(txID, from, to string, amount int64) error {
	if amount <= 0 {
		return ErrInvalidAmount
	}
	if from == to {
		return ErrSameAccount
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	fromBal, okFrom := l.balances[from]
	toBal, okTo := l.balances[to]
	if !okFrom || !okTo {
		return ErrUnknownAccount
	}
	if fromBal < amount && !l.overdraft[from] {
		return ErrInsufficientFunds
	}
	if toBal > math.MaxInt64-amount {
		return ErrInvalidAmount
	}
	l.balances[from], l.balances[to] = fromBal-amount, toBal+amount
	l.entries = append(l.entries, Entry{txID, from, -amount}, Entry{txID, to, amount})
	return nil
}

// ───── idempotency (step 3) ─────

var ErrKeyReused = errors.New("idempotency key reused with a different request")

type Response struct {
	Status int
	Body   []byte
}

type idemEntry struct {
	fingerprint string
	done        chan struct{}
	resp        Response
}

type IdemStore struct {
	mu      sync.Mutex
	entries map[string]*idemEntry
}

func NewIdemStore() *IdemStore { return &IdemStore{entries: map[string]*idemEntry{}} }

func (s *IdemStore) Do(key, fingerprint string, fn func() Response) (Response, bool, error) {
	s.mu.Lock()
	if e, ok := s.entries[key]; ok {
		s.mu.Unlock()
		if e.fingerprint != fingerprint {
			return Response{}, false, ErrKeyReused
		}
		<-e.done
		return e.resp, true, nil
	}
	e := &idemEntry{fingerprint: fingerprint, done: make(chan struct{})}
	s.entries[key] = e
	s.mu.Unlock()
	defer func() {
		if e.resp.Status == 0 || e.resp.Status >= 500 {
			s.mu.Lock()
			delete(s.entries, key)
			s.mu.Unlock()
		}
		close(e.done)
	}()
	e.resp = fn()
	return e.resp, false, nil
}

// ───── HTTP (step 4) ─────

const (
	headerIdempotencyKey = "Idempotency-Key"
	headerReplayed       = "Idempotent-Replayed"
	maxKeyLength         = 64
	maxBodyBytes         = 1 << 20
)

type API struct {
	ledger *Ledger
	idem   *IdemStore
	newID  func() string
}

func (a *API) Routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /payments", a.createPayment)
	return mux
}

type paymentRequest struct {
	From        string \`json:"from"\`
	To          string \`json:"to"\`
	AmountPaise int64  \`json:"amount_paise"\`
}

type payment struct {
	ID          string \`json:"id"\`
	From        string \`json:"from"\`
	To          string \`json:"to"\`
	AmountPaise int64  \`json:"amount_paise"\`
	Status      string \`json:"status"\`
}

func (a *API) createPayment(w http.ResponseWriter, r *http.Request) {
	key := r.Header.Get(headerIdempotencyKey)
	if key == "" || len(key) > maxKeyLength {
		writeResponse(w, errorResponse(http.StatusBadRequest, "missing_idempotency_key"), false)
		return
	}
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxBodyBytes))
	if err != nil {
		writeResponse(w, errorResponse(http.StatusBadRequest, "invalid_body"), false)
		return
	}

	resp, replayed, err := a.idem.Do(key, fingerprint(r, body), func() Response { return a.execute(body) })
	if errors.Is(err, ErrKeyReused) {
		writeResponse(w, errorResponse(http.StatusUnprocessableEntity, "idempotency_key_reused"), false)
		return
	}
	writeResponse(w, resp, replayed)
}

// execute runs the payment once; its Response is what every retry replays.
func (a *API) execute(body []byte) Response {
	var in paymentRequest
	dec := json.NewDecoder(bytes.NewReader(body))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&in); err != nil {
		return errorResponse(http.StatusBadRequest, "invalid_json")
	}

	id := a.newID()
	err := a.ledger.Transfer(id, in.From, in.To, in.AmountPaise)
	switch {
	case errors.Is(err, ErrInvalidAmount), errors.Is(err, ErrSameAccount):
		return errorResponse(http.StatusUnprocessableEntity, "invalid_payment")
	case errors.Is(err, ErrUnknownAccount):
		return errorResponse(http.StatusUnprocessableEntity, "unknown_account")
	case errors.Is(err, ErrInsufficientFunds):
		return errorResponse(http.StatusUnprocessableEntity, "insufficient_funds")
	case err != nil:
		return errorResponse(http.StatusInternalServerError, "internal")
	}
	return jsonResponse(http.StatusCreated, payment{
		ID: id, From: in.From, To: in.To, AmountPaise: in.AmountPaise, Status: "succeeded",
	})
}

func jsonResponse(status int, v any) Response {
	body, err := json.Marshal(v)
	if err != nil {
		return Response{Status: http.StatusInternalServerError, Body: []byte(\`{"error":{"code":"internal"}}\`)}
	}
	return Response{Status: status, Body: body}
}

func errorResponse(status int, code string) Response {
	return jsonResponse(status, map[string]map[string]string{"error": {"code": code}})
}

func writeResponse(w http.ResponseWriter, resp Response, replayed bool) {
	w.Header().Set("Content-Type", "application/json")
	if replayed {
		w.Header().Set(headerReplayed, "true")
	}
	w.WriteHeader(resp.Status)
	_, _ = w.Write(resp.Body)
}

// fingerprint identifies a request so a key cannot be reused for a different one.
func fingerprint(r *http.Request, body []byte) string {
	h := sha256.New()
	h.Write([]byte(r.Method + " " + r.URL.Path + "\\n"))
	h.Write(body)
	return hex.EncodeToString(h.Sum(nil))
}

func main() {
	api := &API{ledger: NewLedger(), idem: NewIdemStore(), newID: func() string { return "pay_1" }}
	_ = api.Routes()
	fmt.Println("POST /payments is exercised by the tests")
}`,
          explain: "The key design choice is that the idempotent unit is a Response, not a domain result: storing the exact status and bytes guarantees a retry sees precisely what the lost response said, including a deterministic 422, so the client's state machine stays consistent. The payment ID is generated inside the idempotent function, so retries cannot mint a second ID. Fingerprinting the raw body before decoding makes key reuse detectable even for bodies that fail to parse. To take this to production: move ledger + idempotency row + outbox event into one Postgres transaction, give keys a TTL, scope keys per API client, and have the outbox relay publish `payment.succeeded` for downstream consumers.",
        },
      ],
      interview: [
        { q: "A client times out on POST /payments and retries. Walk through how your system avoids a double charge.", a: "The client sends the same Idempotency-Key on the retry. The server atomically claims the key (INSERT ... ON CONFLICT in Postgres) together with a fingerprint of the request. If the first attempt finished, its stored status and body are returned unchanged. If it is still running, the retry waits or gets a 409 'in progress' to retry later. If the body differs, it is rejected. The ledger writes and the stored response commit in one transaction, so they can never disagree." },
        { q: "Why int64 minor units instead of a decimal type, and when would you choose decimal?", a: "int64 minor units are exact, fast, map to BIGINT, and make invariants (sums to zero) trivial. A decimal type (shopspring/decimal, Postgres NUMERIC) is better when you need sub-minor precision: FX rates, interest accrual, unit prices with 4+ decimals, or multiple currencies with different exponents. Either way, never float, and make rounding explicit at the boundary." },
        { q: "How do you publish a payment.succeeded event reliably?", a: "Transactional outbox: insert the event row in the same DB transaction as the ledger entries, then a relay reads unsent rows with FOR UPDATE SKIP LOCKED, publishes to Kafka/SNS, and marks them sent. That gives at-least-once delivery without dual-write inconsistencies; consumers deduplicate by event ID. CDC (Debezium reading the WAL) is an alternative relay that avoids polling." },
      ],
    },
  ],
};

export default level;
