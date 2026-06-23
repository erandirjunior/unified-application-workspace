FROM golang:1.22-alpine

# Define o diretório de trabalho dentro do container
WORKDIR /app

# Copia apenas os arquivos de módulo primeiro para cachear dependências
COPY go.mod go.sum ./
RUN go mod download

# Copia o resto do código fonte
COPY . .

# Expõe a porta configurável do servidor
ARG BACKEND_PORT=8080
EXPOSE ${BACKEND_PORT}