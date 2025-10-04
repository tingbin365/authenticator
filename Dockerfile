FROM python:3.11-slim

WORKDIR /app

# Copy requirements and install
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application files
COPY app.py .
COPY templates/ templates/
COPY static/ static/

# Create data directory for persistence
RUN mkdir -p data

# Expose port
EXPOSE 8080

# Run application
CMD ["python", "app.py"]