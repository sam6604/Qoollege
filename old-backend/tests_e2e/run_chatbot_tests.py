#!/usr/bin/env python3
"""
Chatbot test runner that works around dependency issues.
This script runs the chatbot tests using the correct Python path.
"""

import subprocess
import sys
import os

def run_chatbot_tests():
    """Run chatbot tests with proper environment setup."""
    
    # Set up environment
    env = os.environ.copy()
    env['PYTHONPATH'] = '/home/roshan/.local/lib/python3.12/site-packages:/home/roshan/worksapce/qoollege-cluster/qoollege-be/backend/tests_e2e'
    env['HEADLESS'] = 'false'  # Run in visible mode for debugging
    
    test_commands = [
        # Run original chatbot tests
        [
            'python', '-m', 'pytest', 
            'tests/test_chatbot.py', 
            '-v', '-s', '--tb=short'
        ],
        # Run comprehensive chatbot tests
        [
            'python', '-m', 'pytest', 
            'tests/test_chatbot_comprehensive.py::TestChatbotComprehensive::test_chatbot_page_accessibility',
            '-v', '-s', '--tb=short'
        ],
        [
            'python', '-m', 'pytest', 
            'tests/test_chatbot_comprehensive.py::TestChatbotComprehensive::test_chatbot_greeting_responses',
            '-v', '-s', '--tb=short'
        ],
        [
            'python', '-m', 'pytest', 
            'tests/test_chatbot_comprehensive.py::TestChatbotComprehensive::test_university_inquiry_responses',
            '-v', '-s', '--tb=short'
        ],
    ]
    
    print("🚀 Starting chatbot tests...")
    print("=" * 60)
    
    results = []
    
    for i, cmd in enumerate(test_commands, 1):
        print(f"\n📝 Running test command {i}/{len(test_commands)}:")
        print(f"   {' '.join(cmd)}")
        print("-" * 40)
        
        try:
            result = subprocess.run(
                cmd,
                env=env,
                cwd='/home/roshan/worksapce/qoollege-cluster/qoollege-be/backend/tests_e2e',
                capture_output=True,
                text=True,
                timeout=120  # 2 minute timeout per test
            )
            
            print("STDOUT:")
            print(result.stdout)
            
            if result.stderr:
                print("STDERR:")
                print(result.stderr)
            
            if result.returncode == 0:
                print(f"✅ Test command {i} PASSED")
                results.append(("PASS", cmd))
            else:
                print(f"❌ Test command {i} FAILED (return code: {result.returncode})")
                results.append(("FAIL", cmd))
                
        except subprocess.TimeoutExpired:
            print(f"⏰ Test command {i} TIMED OUT")
            results.append(("TIMEOUT", cmd))
        except Exception as e:
            print(f"💥 Test command {i} ERROR: {str(e)}")
            results.append(("ERROR", cmd))
    
    # Summary
    print("\n" + "=" * 60)
    print("📊 TEST SUMMARY")
    print("=" * 60)
    
    passed = sum(1 for r in results if r[0] == "PASS")
    failed = sum(1 for r in results if r[0] == "FAIL")
    errors = sum(1 for r in results if r[0] in ["TIMEOUT", "ERROR"])
    
    print(f"✅ Passed: {passed}")
    print(f"❌ Failed: {failed}")
    print(f"💥 Errors: {errors}")
    print(f"📊 Total:  {len(results)}")
    
    for status, cmd in results:
        status_emoji = {"PASS": "✅", "FAIL": "❌", "TIMEOUT": "⏰", "ERROR": "💥"}
        print(f"{status_emoji[status]} {status}: {' '.join(cmd[:3])}")
    
    return passed, failed, errors

if __name__ == "__main__":
    passed, failed, errors = run_chatbot_tests()
    
    if failed == 0 and errors == 0:
        print("\n🎉 All tests completed successfully!")
        sys.exit(0)
    else:
        print(f"\n⚠️  Some tests failed. Passed: {passed}, Failed: {failed}, Errors: {errors}")
        sys.exit(1)