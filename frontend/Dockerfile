FROM node:20-slim

WORKDIR /app

COPY package*.json ./

RUN npm install

COPY . .

ARG VITE_BACKEND_URL
ENV VITE_BACKEND_URL=$VITE_BACKEND_URL

RUN npm run build

EXPOSE 8080

CMD ["npm", "run", "preview", "--", "--port", "${PORT}", "--host", "0.0.0.0"]
