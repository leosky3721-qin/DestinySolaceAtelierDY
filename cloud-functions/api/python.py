import json
from datetime import datetime

def handler(event, context):
    return {
        "statusCode": 200,
        "headers": {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
            "Access-Control-Allow-Origin": "*"
        },
        "body": json.dumps({
            "txt": "python",
            "timestamp": datetime.now().isoformat(),
            "service": "fate-relief-api-python",
            "runtime": "cloud-function"
        })
    }