FROM python:3.9-slim

RUN apt-get update && apt-get install -y \
    wget \
    gnupg \
    unzip \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Install Chromium
RUN apt-get update && apt-get install -y chromium chromium-driver

# Set display port as an environment variable
ENV DISPLAY=:99

WORKDIR /app
COPY capture_report.py /app/

RUN pip install selenium

CMD ["python", "capture_report.py"]
