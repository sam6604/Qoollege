import threading
import sys
from typing import Any, Optional
from contextlib import contextmanager


class ThreadSafeConsole:
    """Thread-safe console output manager."""
    
    def __init__(self):
        self._lock = threading.Lock()
        self._original_stdout = sys.stdout
        self._original_stderr = sys.stderr
    
    def print(self, *args, **kwargs):
        """Thread-safe print function with encoding handling."""
        with self._lock:
            try:
                print(*args, **kwargs, flush=True)
            except UnicodeEncodeError:
                # Fallback: replace Unicode characters with ASCII equivalents
                safe_args = []
                for arg in args:
                    if isinstance(arg, str):
                        # Replace common emojis with ASCII equivalents
                        safe_arg = (arg.replace('🚀', '[START]')
                                     .replace('⏰', '[TIME]')
                                     .replace('📋', '[TYPE]')
                                     .replace('🌍', '[ENV]')
                                     .replace('⚙️', '[WORKERS]')
                                     .replace('🔑', '[KEY]')
                                     .replace('📄', '[PDF]')
                                     .replace('✅', '[OK]')
                                     .replace('❌', '[ERROR]')
                                     .replace('🔄', '[TRANSFORM]')
                                     .replace('🎉', '[COMPLETE]')
                                     .replace('🏁', '[FINISHED]')
                                     .replace('⏹️', '[STOPPED]')
                                     .replace('💥', '[FAILED]'))
                        safe_args.append(safe_arg)
                    else:
                        safe_args.append(arg)
                print(*safe_args, **kwargs, flush=True)
    
    def print_error(self, *args, **kwargs):
        """Thread-safe error printing."""
        with self._lock:
            print(*args, **kwargs, file=sys.stderr, flush=True)
    
    @contextmanager
    def locked_output(self):
        """Context manager for multiple related prints."""
        with self._lock:
            yield
    
    def flush(self):
        """Flush output streams."""
        with self._lock:
            sys.stdout.flush()
            sys.stderr.flush()


# Global thread-safe console instance
console = ThreadSafeConsole()


class ThreadSafeTQDM:
    """Thread-safe wrapper for tqdm progress bars."""
    
    _lock = threading.Lock()
    _active_bars = {}  # Track active progress bars by thread
    
    @classmethod
    def create_bar(cls, total, desc="Processing", unit="item", **kwargs):
        """Create a thread-safe progress bar."""
        from tqdm import tqdm
        
        thread_id = threading.get_ident()
        
        with cls._lock:
            # Close any existing bar for this thread
            if thread_id in cls._active_bars:
                try:
                    cls._active_bars[thread_id].close()
                except:
                    pass
            
            # Create new progress bar
            bar = tqdm(
                total=total,
                desc=desc,
                unit=unit,
                position=len(cls._active_bars),  # Stack bars vertically
                leave=True,
                **kwargs
            )
            
            cls._active_bars[thread_id] = bar
            return ThreadSafeProgressBar(bar, thread_id)
    
    @classmethod
    def cleanup_thread_bars(cls):
        """Clean up progress bars for current thread."""
        thread_id = threading.get_ident()
        
        with cls._lock:
            if thread_id in cls._active_bars:
                try:
                    cls._active_bars[thread_id].close()
                    del cls._active_bars[thread_id]
                except:
                    pass


class ThreadSafeProgressBar:
    """Thread-safe progress bar wrapper."""
    
    def __init__(self, tqdm_bar, thread_id):
        self.bar = tqdm_bar
        self.thread_id = thread_id
        self._local_lock = threading.Lock()
    
    def update(self, n=1):
        """Update progress bar."""
        with self._local_lock:
            try:
                self.bar.update(n)
            except:
                pass
    
    def set_postfix(self, *args, **kwargs):
        """Set postfix for progress bar."""
        with self._local_lock:
            try:
                if args:
                    self.bar.set_postfix(*args, **kwargs)
                else:
                    self.bar.set_postfix(**kwargs)
            except:
                pass
    
    def set_description(self, desc):
        """Set description for progress bar."""
        with self._local_lock:
            try:
                self.bar.set_description(desc)
            except:
                pass
    
    def close(self):
        """Close progress bar."""
        with self._local_lock:
            try:
                self.bar.close()
                # Remove from active bars
                with ThreadSafeTQDM._lock:
                    if self.thread_id in ThreadSafeTQDM._active_bars:
                        del ThreadSafeTQDM._active_bars[self.thread_id]
            except:
                pass
    
    def __enter__(self):
        return self
    
    def __exit__(self, exc_type, exc_val, exc_tb):
        self.close()


def safe_print(*args, **kwargs):
    """Convenience function for thread-safe printing."""
    console.print(*args, **kwargs)


def safe_print_error(*args, **kwargs):
    """Convenience function for thread-safe error printing."""
    console.print_error(*args, **kwargs)