"""convert admission and graduation rates to percentage format

Revision ID: 12345abc6789
Revises: c6db36654313
Create Date: 2025-09-03 00:00:00.000000

"""
from alembic import op


# revision identifiers, used by Alembic.
revision = '12345abc6789'
down_revision = 'c6db36654313'
branch_labels = None
depends_on = None


def upgrade():
    """
    Convert admission_rate and graduation_rate from decimal format (0-1) to percentage format (0-100)
    """
    print("Converting admission and graduation rates from decimal to percentage format...")
    
    try:
        # Update admission_rate: multiply by 100 only if the value is <= 1 (decimal format)
        op.execute("""
            UPDATE universities 
            SET admission_rate = admission_rate * 100 
            WHERE admission_rate IS NOT NULL 
            AND admission_rate <= 1
        """)
        
        # Update graduation_rate: multiply by 100 only if the value is <= 1 (decimal format)
        op.execute("""
            UPDATE universities 
            SET graduation_rate = graduation_rate * 100 
            WHERE graduation_rate IS NOT NULL 
            AND graduation_rate <= 1
        """)
        
        print("Successfully converted rates to percentage format")
        
    except Exception as e:
        print(f"Error during rate conversion: {str(e)}")
        raise


def downgrade():
    """
    Convert admission_rate and graduation_rate back from percentage format (0-100) to decimal format (0-1)
    """
    print("Converting admission and graduation rates from percentage to decimal format...")
    
    try:
        # Update admission_rate: divide by 100 only if the value is > 1 (percentage format)
        op.execute("""
            UPDATE universities 
            SET admission_rate = admission_rate / 100 
            WHERE admission_rate IS NOT NULL 
            AND admission_rate > 1
        """)
        
        # Update graduation_rate: divide by 100 only if the value is > 1 (percentage format)
        op.execute("""
            UPDATE universities 
            SET graduation_rate = graduation_rate / 100 
            WHERE graduation_rate IS NOT NULL 
            AND graduation_rate > 1
        """)
        
        print("Successfully converted rates back to decimal format")
        
    except Exception as e:
        print(f"Error during rate conversion rollback: {str(e)}")
        raise