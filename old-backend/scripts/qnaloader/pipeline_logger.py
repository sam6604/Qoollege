import json
from datetime import datetime
from pathlib import Path
from typing import Dict, Any, Optional


class PipelineLogger:
    """Simple logging utility for pipeline operations."""
    
    def __init__(self, pipeline_name: str, log_file: str):
        self.pipeline_name = pipeline_name
        self.log_file = Path(log_file)
        self.log_file.parent.mkdir(parents=True, exist_ok=True)
        self._initialize_log()
    
    def _initialize_log(self):
        """Initialize log file if it doesn't exist."""
        if not self.log_file.exists():
            initial_data = {
                "pipeline": self.pipeline_name,
                "created_at": datetime.now().isoformat(),
                "status": "initialized",
                "entries": []
            }
            self._write_log(initial_data)
    
    def _read_log(self) -> Dict[str, Any]:
        """Read current log data."""
        if self.log_file.exists():
            with open(self.log_file, 'r', encoding='utf-8') as f:
                content = f.read().strip()
                if not content:
                    # Empty file, return default structure
                    return {
                        "pipeline": self.pipeline_name,
                        "created_at": datetime.now().isoformat(),
                        "status": "initialized",
                        "entries": []
                    }
                return json.loads(content)
        return {}
    
    def _write_log(self, data: Dict[str, Any]):
        """Write log data to file."""
        with open(self.log_file, 'w', encoding='utf-8') as f:
            json.dump(data, f, indent=2, default=str)
    
    def log(self, message: str, level: str = "info", details: Optional[Dict] = None):
        """Add a log entry."""
        log_data = self._read_log()
        
        entry = {
            "timestamp": datetime.now().isoformat(),
            "level": level,
            "message": message
        }
        if details:
            entry["details"] = details
        
        log_data["entries"].append(entry)
        log_data["last_updated"] = datetime.now().isoformat()
        self._write_log(log_data)
    
    def set_status(self, status: str, details: Optional[Dict] = None):
        """Update pipeline status."""
        log_data = self._read_log()
        log_data["status"] = status
        log_data["status_updated_at"] = datetime.now().isoformat()
        
        if details:
            log_data["status_details"] = details
        
        self._write_log(log_data)
    
    def get_status(self) -> str:
        """Get current pipeline status."""
        log_data = self._read_log()
        return log_data.get("status", "unknown")
    
    def add_result(self, result_data: Dict[str, Any]):
        """Add result data to log."""
        log_data = self._read_log()
        log_data["result"] = result_data
        log_data["completed_at"] = datetime.now().isoformat()
        self._write_log(log_data)