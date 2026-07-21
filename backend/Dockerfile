FROM python:3.13-slim

WORKDIR /app

# Install system dependencies for psycopg2 and other ML tools if needed
RUN apt-get update && apt-get install -y libpq-dev gcc && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
RUN pip install --no-cache-dir gunicorn psycopg2-binary

COPY . .

ENV FLASK_APP=app.py
ENV FLASK_CONFIG=prod

EXPOSE 5000

CMD ["gunicorn", "--bind", "0.0.0.0:5000", "app:create_app()"]
