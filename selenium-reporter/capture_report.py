import os
import time
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

def main():
    print("Starting Selenium report generation...")
    grafana_url = os.environ.get('GRAFANA_URL', 'http://localhost:3000')
    grafana_user = os.environ.get('GRAFANA_USER', 'admin')
    grafana_password = os.environ.get('GRAFANA_PASSWORD', 'admin')

    chrome_options = Options()
    chrome_options.add_argument("--headless")
    chrome_options.add_argument("--no-sandbox")
    chrome_options.add_argument("--disable-dev-shm-usage")
    chrome_options.add_argument("--window-size=1920,1080")

    print(f"Connecting to Grafana at {grafana_url}")
    driver = webdriver.Chrome(options=chrome_options)
    
    try:
        # Navigate to login page
        driver.get(f"{grafana_url}/login")
        
        # Wait for login fields
        wait = WebDriverWait(driver, 10)
        user_input = wait.until(EC.presence_of_element_located((By.NAME, "user")))
        pass_input = driver.find_element(By.NAME, "password")
        
        # Log in
        user_input.send_keys(grafana_user)
        pass_input.send_keys(grafana_password)
        driver.find_element(By.CSS_SELECTOR, "button[type='submit']").click()
        
        # Wait for dashboard to load
        wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, ".page-toolbar")))
        time.sleep(5) # Wait for panels to render
        
        # Take screenshot
        screenshot_path = "/tmp/grafana_report.png"
        driver.save_screenshot(screenshot_path)
        print(f"Screenshot successfully saved to {screenshot_path}")
        
        # Simulate sending email
        print("Simulating email dispatch with report attached...")
        time.sleep(2)
        print("Report generation and dispatch successful.")
        
    except Exception as e:
        print(f"Error generating report: {e}")
        raise e
    finally:
        driver.quit()

if __name__ == "__main__":
    main()
