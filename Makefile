# ─── ERP Anduril — Makefile ──────────────────────────────────────────────────
# Uso:  make <comando>
# Requer: Docker Desktop com Compose V2

.PHONY: help up down dev dev-down build logs ps \
        test test-backend test-backend-cov \
        db-shell db-backup db-restore db-seed \
        clean prune

# ─── Configuração ─────────────────────────────────────────────────────────────
COMPOSE        = docker compose
COMPOSE_DEV    = docker compose -f docker-compose.yml -f docker-compose.dev.yml
BACKEND        = anduril-backend
FRONTEND       = anduril-frontend
DB_VOLUME      = erp_db_data
BACKUP_DIR     = ./backups
TIMESTAMP      = $(shell powershell -Command "Get-Date -Format 'yyyyMMdd_HHmmss'")

# ─── Padrão ───────────────────────────────────────────────────────────────────
.DEFAULT_GOAL := help

help: ## Mostra esta ajuda
	@echo ""
	@echo "  ERP Anduril — Comandos Docker"
	@echo "  ══════════════════════════════════════════════════"
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) \
		| awk 'BEGIN {FS = ":.*?## "}; {printf "  %-22s %s\n", $$1, $$2}'
	@echo ""

# ─── Produção ─────────────────────────────────────────────────────────────────
up: ## Sobe toda a stack em produção (build se necessário)
	$(COMPOSE) up -d --build
	@echo ""
	@echo "  ✅ Stack rodando:"
	@echo "     Frontend: http://localhost:80"
	@echo "     Backend:  http://localhost:3000"
	@echo ""

down: ## Para e remove os containers (volumes preservados)
	$(COMPOSE) down

build: ## Força rebuild das imagens sem cache
	$(COMPOSE) build --no-cache

logs: ## Exibe logs em tempo real (Ctrl+C para sair)
	$(COMPOSE) logs -f

logs-backend: ## Logs apenas do backend
	$(COMPOSE) logs -f backend

logs-frontend: ## Logs apenas do frontend (Nginx)
	$(COMPOSE) logs -f frontend

ps: ## Lista containers e status
	$(COMPOSE) ps

restart: ## Reinicia os containers sem rebuild
	$(COMPOSE) restart

# ─── Desenvolvimento ──────────────────────────────────────────────────────────
dev: ## Sobe em modo desenvolvimento (hot-reload backend + Vite HMR)
	$(COMPOSE_DEV) up -d --build
	@echo ""
	@echo "  🔥 Dev stack rodando:"
	@echo "     Frontend (Vite HMR): http://localhost:5173"
	@echo "     Backend (watch):     http://localhost:3000"
	@echo ""

dev-down: ## Para o ambiente de desenvolvimento
	$(COMPOSE_DEV) down

dev-logs: ## Logs do ambiente de desenvolvimento
	$(COMPOSE_DEV) logs -f

# ─── Testes ───────────────────────────────────────────────────────────────────
test: ## Roda TODOS os testes unitários dentro do container
	$(COMPOSE) exec backend npx jest --forceExit --no-coverage

test-watch: ## Roda os testes em modo watch
	$(COMPOSE) exec backend npx jest --watch

test-cov: ## Roda os testes com cobertura de código
	$(COMPOSE) exec backend npx jest --coverage --forceExit

test-local: ## Roda os testes localmente (sem Docker)
	cd backend && npm test -- --forceExit --no-coverage

# ─── Banco de Dados ───────────────────────────────────────────────────────────
db-shell: ## Abre o shell SQLite interativo dentro do container
	$(COMPOSE) exec backend sh -c "sqlite3 /app/data/database.sqlite"

db-backup: ## Faz backup do banco para ./backups/
	@mkdir -p $(BACKUP_DIR)
	$(COMPOSE) exec backend sh -c "cp /app/data/database.sqlite /tmp/backup.sqlite"
	docker cp $(BACKEND):/tmp/backup.sqlite $(BACKUP_DIR)/database_$(TIMESTAMP).sqlite
	@echo "  💾 Backup salvo em $(BACKUP_DIR)/database_$(TIMESTAMP).sqlite"

db-restore: ## Restaura backup para o container (BACKUP=./backups/arquivo.sqlite)
	@if [ -z "$(BACKUP)" ]; then echo "  ❌ Use: make db-restore BACKUP=./backups/arquivo.sqlite"; exit 1; fi
	docker cp $(BACKUP) $(BACKEND):/tmp/restore.sqlite
	$(COMPOSE) exec backend sh -c "cp /tmp/restore.sqlite /app/data/database.sqlite"
	$(COMPOSE) restart backend
	@echo "  ✅ Banco restaurado de $(BACKUP)"

db-seed: ## Importa o database.sqlite local para o container (primeiro setup)
	@if [ ! -f ./backend/database.sqlite ]; then echo "  ❌ Arquivo ./backend/database.sqlite não encontrado"; exit 1; fi
	docker cp ./backend/database.sqlite $(BACKEND):/app/data/database.sqlite
	$(COMPOSE) restart backend
	@echo "  ✅ Banco importado para o container"

db-inspect: ## Lista tabelas e contagem de registros
	$(COMPOSE) exec backend sh -c "sqlite3 /app/data/database.sqlite '.tables'"

# ─── Limpeza ──────────────────────────────────────────────────────────────────
clean: ## Para containers e remove imagens buildadas
	$(COMPOSE) down --rmi local

prune: ## ⚠️  Remove tudo incluindo volumes (APAGA O BANCO!)
	@echo "  ⚠️  ATENÇÃO: Isso vai APAGAR o banco de dados!"
	@echo "  Pressione Ctrl+C para cancelar, ou aguarde 5 segundos..."
	@sleep 5
	$(COMPOSE) down -v --rmi all
	docker image prune -f
E2E_COMPOSE_FILE ?= docker-compose.test.yml
E2E_DB_SNAPSHOT ?= backend/database.sqlite
E2E_DB_DIR ?= backend/.e2e
E2E_DB_PATH ?= $(E2E_DB_DIR)/database.sqlite
E2E_CNAB_DIR ?= $(E2E_DB_DIR)/cnab

.PHONY: e2e-up e2e-down e2e e2e-ui

e2e-up:
	@echo "=> Preparando snapshot SQLite para testes E2E"
	@mkdir -p "$(E2E_DB_DIR)" "$(E2E_CNAB_DIR)"
	@if [ ! -f "$(E2E_DB_SNAPSHOT)" ]; then \
		echo "Arquivo de snapshot não encontrado: $(E2E_DB_SNAPSHOT)"; \
		exit 1; \
	fi
	@cp -f "$(E2E_DB_SNAPSHOT)" "$(E2E_DB_PATH)"
	@echo "=> Subindo stack E2E isolada ($(E2E_COMPOSE_FILE))"
	@docker compose -f "$(E2E_COMPOSE_FILE)" up --build -d

e2e-down:
	@echo "=> Derrubando stack E2E isolada"
	@docker compose -f "$(E2E_COMPOSE_FILE)" down --remove-orphans

e2e: e2e-up
	@echo "=> Rodando Playwright headless"
	@cd frontend && npx playwright test

e2e-ui: e2e-up
	@echo "=> Rodando Playwright UI"
	@cd frontend && npx playwright test --ui
