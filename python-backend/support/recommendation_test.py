from app.support.recommendation_iii import get

student_academic = {"SAT": 1500, "ACT": 33, "GPA": 3.8}

student_preference = {
    "geography": {
        "state": "FL",
        "urbanRural": "",
        "localAmenities": [],
        "campusSize": ""
    },
    "academics": {
        "major": [
            "computer-and-information-sciences"
        ]
    },
    "financialData": {
        "budget": 50000,
        "scholarships": False
    },
    "campusFacilities": {
        "dormFacilities": False,
        "cafeteria": False,
        "library": False,
        "commuteServices": False,
        "labfacilities": []
    },
    "athletics": {
        "collegiate": []
    },
    "Demographic": {
        "genderParticipation": ""
    }
}

def test_get():
    result = get(student_academic, student_preference)
    assert isinstance(result, list)
    # print(result)
    # assert len(result) > 0
    # for college in result:
    #     assert isinstance(college, dict)

if __name__ == "__main__":
    test_get()
    print("All tests passed.")
