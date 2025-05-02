import type {
  University,
  UniversityData,
  UniversityResponse,
} from "@/types/admin-universtiy";

import UniversityFormWrapper from "./university-form-wrapper";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import UniversityStoreUpdater from "./university-store-updater"
import ApprovalButton from "@/components/admin/universities/approval-button";
import { auth } from "@/auth";
import ApproveRejectButton from "@/components/admin/universities/approve-reject-button";

async function getUniversity(
  universityId: string
): Promise<UniversityResponse> {
  try {
    console.log("UNID", universityId);
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/${universityId}`,
      {
        method: "GET",
      }
    );

    if (!response.ok) {
      const errorText = await response.text(); // log the actual response
      console.error("API Error Response:", response.status, errorText);
      throw new Error("Failed to fetch university data");
    }


    return response.json();
  } catch (error) {
    console.error("Error fetching preferences:", error);
    // Return empty preferences if fetch fails
    return {} as UniversityResponse;
  }
}

async function getUniversitySources(
  universityId: string
) {
  console.log("UNID", universityId)

  const response = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/university/${universityId}/sources`,
    {
      method: "GET"
    }
  )

  if (!response.ok) {
    const errorText = await response.text(); // log the actual response
    console.error("API Error Response:", response.status, errorText);
    throw new Error("Failed to fetch university sources data");
  }

  const result = await response.json()
  console.log("Sources Result", result)

  return result

}

// const dummySourceData = [
//   {
//     "university_id": "790d9aa3-7fbc-59b3-98fb-c240c35d14c9",
//     "field": "contact",
//     "id": "474c0777-ca33-42a9-9551-54c1042c9733",
//     "source": [
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqAI0xjfyk2W_Jebzafk2KwW82T5H1Z6AIlwGv7Nvy8bTk1Xvk7bsJuPfrULKHV49BnaSFZJQcEtTp_DY_tUGKVmmcutK3t8kkshWXjMRnmSddaxLa9QmwMhO_XFiXGS-T8CAch4=",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqALu145fvaj3E97znGMwvS5iu49KkneL9EkYqgFAUyCdOkdxlQVKm6tckXx9e5y1F3hA6lLBy5L5-JaZlruNY9alpVFS1ZMRaTzMCl7ZQufIdJA-OVapXG09xU2Bcoc-33Xca9OSLXHE_QRMOa1-eEdIHu-67k48bCk_CQRAlZndT-oGI9lXRKo1tDQZqJi6at7mfdlA26PfxA==",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqAJOgYVtH6th5Wi_-UGUBk6vJt0Lsh6YTKFkzMhjnn0YbhkmBQ-b8e39SKNZQL8qphcnaNopA-CbR8frYouXhcN4e6qdzgBmTyRGI3-QpX7luCBR2Mtk-bdfpGBAVtfZXo2rROfyvkrmD4sQOyyv8ZTQBuxOsx-Mbnyssq3F2all",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqAIIXOBau_jvY5SMraQJZclSDWlpmEQRsp96ovPu6YxdSxkR1cqeEWrj1NOnzlTx5h4ah_lxNQKnALwPGMqq5wiBRsRc2Jsqm_U8TDULrwsmU0Cbl5rKzS6uL2jR_4duQurAeGcjhwtU",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqAIuVUqZopTr4FZsYWg4O9QlVK_LzjfAne1qlYE0o0LSLZV0ZmZi6Z9wWq-6K82fc2nAkkBSfndFXd0_uTFOQatzh90J4MMXk0Ut4mQkXGaGZCCYRWQZVkvrG0PpH_LMkQOIQfmnDhIHWScvizLtkbAryj5UnrzNQy0QB8fZ6gIKA8M=",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqAK0J2PLn-eo63nxh6TVKqzRO_nguwrywK3AokePogDVICnVVc349tgM-xZav9opxH3ZbDMpUluLMEGyDuK0YKdOJb3-rJByDSXXLhmNfPVWtXCmHuXtxA==",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqAKanCxWM-LTWdVlexquiQ4DHHhmTkZ_FbWmWNt9KMndz_73MMVb1h_JVYSdA0tXfe13BUNgaiYpzHYm4gk9uxDwXR9I11VaWd8dRgZTFUzaRPpnln71FL0HlDUnvvrq2-sts_yRNXDSedhZu9jPeZaOakaA5fTXJ1wn16giT3jzL0lRiKjtAmoeaaO5WcixjZaeICcTYyEkVbM="
//     ]
//   },
//   {
//     "university_id": "790d9aa3-7fbc-59b3-98fb-c240c35d14c9",
//     "field": "academics.tuition",
//     "id": "27f6bfc8-ad75-4913-8367-6e6eab36aaf2",
//     "source": [
//       "https://nces.ed.gov/collegenavigator/?id=135337"
//     ]
//   },
//   {
//     "university_id": "790d9aa3-7fbc-59b3-98fb-c240c35d14c9",
//     "field": "academics.application_methods.ins_url",
//     "id": "50d67a4c-4af7-4e38-9720-45b0dc1c04c0",
//     "source": [
//       "https://www.genesiscareer.edu/trade-jobs-what-makes-them-highly-lucrative-today/",
//       "https://www.genesiscareer.edu/cookeville-net-price-calculator/",
//       "https://www.genesiscareer.edu/blog/",
//       "https://www.genesiscareer.edu/financial-aid/",
//       "https://www.genesiscareer.edu/admissions/",
//       "https://www.genesiscareer.edu/hvacr-technicial/",
//       "https://www.genesiscareer.edu/nashville-tn/",
//       "https://www.genesiscareer.edu/dalton-ga/",
//       "https://www.genesiscareer.edu/lebanon-tn/",
//       "https://www.genesiscareer.edu/tucker-ga/"
//     ]
//   },
//   {
//     "university_id": "790d9aa3-7fbc-59b3-98fb-c240c35d14c9",
//     "field": "academics.application_methods.deadline",
//     "id": "b1a76e1f-ab8e-499e-9038-8ed920f20d0f",
//     "source": [
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqAL8r2IlGUcLp-JBYUYtHvlPAJjE1EKxj3zinGnxg9mn2L3ra-H3Kad5w43S4hRdk56OsMjdq_68FZHXit1m5PzFM2Z0d1UMLaiUA9JY53FqYEjNP3SSEOQRcm4KQLI1fW94MJ8zpvzqIg6_pPLF56-ONdJTXtDPcqUEfiU_",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqAKC6o-GFOXF7X5-UQ4Hm35PE5NBk3tDp1dy1vFy9nYb2hx0vxBcN2r7erh-gFLC9wbR_b7ek153JUujjpt-KihmQpq3jY6yTlHNBfDjg2V_PgSjhvTDD6SR4cYCA7e3MKSoYJgUUyLF254EhBNFm31_JS4fwTYs7IAxz_9e7svh",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqALsTAHCSW4X-1xCdU0zEeZoGQBQl9-gCDSAEehAGRedmD0HCxyuJ-d45mOG1yHjE7ESfhQrkaZ1mXFRoxNQf8HPCt5eyCVRg2JBqTtdj9LrCxqK6MkLKkNr5euNWojEJein6TWF3PU3AC0H2T57eVqDa49KsfmGqU4c5TCDy1A=",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqAL_V_8M_SzNltQPC5wcW-byYmgpCOKUpErysQm8w7_GmDF9lzFH5YtBF0peU0rIOvZhat6mdko2pqKtJ85d3InE7XNh6hXwpZ38iYtHQw8in9kCUOfzvlcqddx4u3ti1ZE9IMgEacwkF_4OjiNQ26Bf",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqALXar1iN5OxNwHf3eUE3-d47_FSg0o0Il45LhTSpoFeOW--vXnU7lV6n2asiOHXWJjElKS31Dc9v0Z3D8LF15MIEVUUfdCg2CNrmMOgwqxZp6FRVHNA3w=="
//     ]
//   },
//   {
//     "university_id": "790d9aa3-7fbc-59b3-98fb-c240c35d14c9",
//     "field": "academics.graduation_rate",
//     "id": "33027c40-02e0-4521-a6ae-2ab0ef56fb88",
//     "source": [
//       "https://www.genesiscareer.edu/trade-jobs-what-makes-them-highly-lucrative-today/",
//       "https://nces.ed.gov/collegenavigator/?id=135337"
//     ]
//   },
//   {
//     "university_id": "790d9aa3-7fbc-59b3-98fb-c240c35d14c9",
//     "field": "academics.admissions.optional",
//     "id": "1054e818-5c64-4963-8084-649eab5c2ed8",
//     "source": [
//       "https://www.genesiscareer.edu/career-center/",
//       "https://www.genesiscareer.edu/medical-assistants-certification"
//     ]
//   },
//   {
//     "university_id": "790d9aa3-7fbc-59b3-98fb-c240c35d14c9",
//     "field": "academics.admissions.sat_scores",
//     "id": "dca927c8-a4e3-4d04-9936-cf1db6e54b08",
//     "source": [
//       "https://www.studentnumbers.com/colleges/loraines-academy-spa/admissions"
//     ]
//   },
//   {
//     "university_id": "790d9aa3-7fbc-59b3-98fb-c240c35d14c9",
//     "field": "academics.admissions.cgpa_scores",
//     "id": "2ff5c585-2757-4162-8bf2-fb8b19c5340d",
//     "source": [
//       "https://nces.ed.gov/collegenavigator/?id=135337"
//     ]
//   },
//   {
//     "university_id": "790d9aa3-7fbc-59b3-98fb-c240c35d14c9",
//     "field": "academics.admissions.weighted_cgpa_scores",
//     "id": "2208bc6f-38cb-41df-8e9f-ecaa25937bf0",
//     "source": [
//       "https://nces.ed.gov/collegenavigator/?id=135337"
//     ]
//   },
//   {
//     "university_id": "790d9aa3-7fbc-59b3-98fb-c240c35d14c9",
//     "field": "academics.programs.601a6b1a-e29f-4055-a84f-af250c1f5bf4",
//     "id": "64fdcc14-71b0-42f9-a392-56427246bd85",
//     "source": [
//       "https://www.lorainesacademy.edu/"
//     ]
//   },
//   {
//     "university_id": "790d9aa3-7fbc-59b3-98fb-c240c35d14c9",
//     "field": "academics.programs.00aa1b89-bdba-43b8-af30-97d3020a5d51",
//     "id": "e1e5379d-67ae-44d4-a695-7ee20791ac82",
//     "source": [
//       "https://www.lorainesacademy.edu/"
//     ]
//   },
//   {
//     "university_id": "790d9aa3-7fbc-59b3-98fb-c240c35d14c9",
//     "field": "academics.programs.601a6b1a-e29f-4055-a84f-af250c1f5bf4.cost_per_credit",
//     "id": "2edfbc03-ef8b-46a2-aaa9-4bb06900b48a",
//     "source": [
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqALvfE-526cjU9vKCjm_LguVXnan-467KHtZ18KN5cZQNK5BkZRGrW7o6YlZ8K_IZI6j-gbT6BSqr-edW7Q794n3NPtlETNameE0nggXH_lBMgT4O60zUD-2LKWYCmvPnD6gI5VN7YY-8Tk7Nq8a84I39sHtR6L5aymzRnRu_rzNpvos0YQ-",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqAIU4WWqSSzvR4QlXoQByvl3_axDpo-j6zpa892Pp5A4PBbuR8BjdEL5tO-isf9jlmqV_hsNhhIj50UYi-Co7hPEOPA9SeBSIt3Lp6EsiTryBtd8GusY8TZ4ZlNe_IlPAT832u2jbB5PzqQezfCkj0VE6aJc_oYaypZGZVHuDQLJ3-0DLKejJJTwyF6qwGK3",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqAJ4fFgqXr0BTllKZhbEdh5n0pJ6qzk4zKuvXP1lwdA5TjX5IxGt9uYsxFpfOtSLE_AvHXS7eXNbgQBd9mgnvfZT42zy6YFIGumcaP88oTnXPb7fB-3fn3c3g7QcMYu1WyBrcfDTY1nAHs-daaFxHV1CcA8e--4FuUrdKXxwNEYzSW8=",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqAKdKiWlO-q4guCdb4ph_AOaQZwcDbXRmimlZHzhg2pCW6E3P-CA8u6lzv6_VypsckkS-TOIPPqodNL2z7CdC5lOt0S8YnQ6UxUrDpSEDXbvuNWUT2oCZs-Niq6JCaRj6lamHvPuLcI-zw=="
//     ]
//   },
//   {
//     "university_id": "790d9aa3-7fbc-59b3-98fb-c240c35d14c9",
//     "field": "academics.programs.00aa1b89-bdba-43b8-af30-97d3020a5d51.cost_per_credit",
//     "id": "d750d902-ad0b-46d4-9c72-7ee8b0eb4483",
//     "source": [
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqALHNNMZbuwCI3w90LtngiuoA8L-KLVPaB-0v8XaEfhZ8rMGbD_qYsmJP32sAaKJ9NExXERv78PiZ0G_SCxNGHg6jQ0_3lMjCt40NchWXJNnASwX9UPTVor5OTtfwzStNuWXSyxxckkkOA==",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqAL4oOqcqDNuHtftqgIswBSoqaoW3KBWtKL8c91hMh8qJQkejHD6zR9CbBIVSMdigosP4-VpLpNwL8KDiL-5TqD6I8p0NHkcS3ezpXokKsZAeIW9ZD3F3B7gHW37sT7FCkBB4ct1",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqAKSS-nyPG3eJP97YZ2zpef-9fGC4kB2GAz0UmnVKjp8n_CDC5vAaZlqMvAx5_TflfIBHMMvx1VDYntAIOxYcK96mJZApCFLTFGXrswoYVnAWso-USFF64xzHlB-n8s0ecFnUtzJFjeIr9v6FdeNdciW5uMkH4MoYZuyTYruMcdakDUnEOn9-Xud826PwSmX5iPTLmhphQw=",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqALmQc89KUDN4tiu796NPbUE1PLjLy7fOQMzDLW5M8P-1Va3ezY9Q1E45386t_XkeZpwDR3YXXHlhmnpz_iK68xVarTBdGdKKzCAekDuAmk7da7uVSZdOYuSxYDfL9Zvi0MKVI-jMsvEeCcZyjvX_aHWd8Ubg2yAb2V5x-gNrswDt1GQz-GC",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqAI_XRwl4_1KqQxVeZ1j9Y6NAGcDZW3WJXU_7SpQJ6unptozCcuGUyGyrtvMji2QLW2QSpAfyfL4NcgZ-AS3I7wKnS20KC-498S10gAr13W1ba9r-hpUmBeCCjj_Ya3HREjsVnj6dTn01lcnqzLaYZCfuu73kFRCcDZZsAWpD8ez2_Q=",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqAK5DCyJDb7HM7190rPfkQGVksapMrDHkfvueglBQ6cB1cjPJvRSJtDs49XCg-JV5MNCUNI1aCkY9XStfguKp3BD2_ssr4Np1QFQNlqta6cqCR0f0C9eUuEMD2RlwkDpOTTIpswGy8yF0CwO0L1G_nOsm_DhM1zPespscVfGHohClww=",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqAKe7HuSkuzTRwjKB2LzqwyEhiIbqJtRbS-mOyn1XDmqvEa3Xfpf3D7S4nx6dXC3Pf91otzo2Lg0zBmhuY_u8v0CkFclDInH9SFj0Bjf7JRa4VW0uNwdo_M8b0VmtHe1FhBwgQ4AMNM439JP4hrYtC_BSndD9v-27N2CABZi",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqAJTECLLvUHmHY8MTRWlsIywrE1N-i8pQeoPo8fzBLDXAS7m4Ja0Q3jAg5kO53d6aIDqFiKgu87n_alw7wHFvL79maWjOePCyMVH_8EQ1Tsmz0A_UhC0Yn472ftarcrT6dkgjwStg1Yjbn_VQzOI9BLg",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqAKU4cri0innJubYoTH1UJnsXSpklvYhf_MiLnwJRfJScohOFH0Ykikcg-eFbP1UG1NUPwxKSNSZTjiqXajgb1_yHloWFcJYyJhTEdY9KNURqg82heKYKMDIpFaoVT0cZjwukgBL9a7jzd4WvI1rskCGQeVYkjbDS0CtJsqlaa4aBnrcEhO7LUfg07wANyT8nNQX908=",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqAKFTkkDBYKGtZ36l_aFGvX0Qp1X7e_OV7klUbYpQWFXyIbCNvuaW_mFgF_-ZOaUUV3vcfXq4NCJJ3focJ66AvDAgiScyYeS0LHQerJE2GFrx8onE7-j-Y2XpIqgdbQq_26P3NERPLMgds3a9rNUThVExoTMY-tgI2EPI8HtAzhmTPQ1AA==",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqAJWD-hhxgcGGm0tlVWxhU-rkQ6Y3d1XKmf0MrWorOiD0iKBXuNW770-jUuYZ21wnzUitqW9BsU0700AJBNb6WJpuPwlS976sLQzU_lQUn0Oz-XlLJGVOTyd7djwGHl4ntxS-6DC1OWTe5V_qiDfEkguRIuIf9APIpra5h1e6Jxm"
//     ]
//   },
//   {
//     "university_id": "790d9aa3-7fbc-59b3-98fb-c240c35d14c9",
//     "field": "athletics",
//     "id": "272a3465-8e86-49f7-a188-e679b22c868c",
//     "source": [
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqAJtTc0-u8Jowg8c4hWIQRYYhNsIKP-4wC9qzAC6Jc5Uljxlnz613gmzaO8SA7NmsYddTwSKoPuayrJDJAvA-_Y-ps2-KexAOiisAi334kwsg3kk6hKzzI66ctMrhejLfO3-CWYvMnZeIW5odDjgQWGGhxHH0P5oHg==",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqAL3x9dFuSMnG_lNn6MJmwCob8Kht9d2uyODD50NXUNTpBxZ_a4PRr7LXPlOMTBIo1IMKJqzR0Fp4EHDr8Mn5HzSzhAEea0TCqjjybYWDCVEmoJ1GhMdfxFjqogOzNSbkL6wMaZn0ZtqNKwtIw==",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqAKCijIQ5iPoAlgDD0mpdViC-HBFWcBD9GJUI4l8w81k6ycL1XW7aqI8BVPpZveE9AYbadnJ-50wAhSgPRrSxsEzcVeCB5H8I6bjYD9dzUWA_deaia2djm7dw_CU3daN_Bk-gAt6Z0pfgsq12DBS27lIXjLvWiRbLxg1ITasqedE",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqAK42y8O_mJNyYALRnNIRfQ83f1JYPHUWOeMw6957MNZLW_imQRwmyIfyYfmfjBzdBmmlkpt9DqoHn6RGjgH9xVCIMrCAeKuFqPLSNb-xcSom2WEGjbFRFRUrVONj90sjoG92h4Do7Xefhho1rXhcESxUkiz-g==",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqAIeeuWvOP10u6I-g88eUu-kR1RI8LCmK4nWlVa_f8TQWK72LwCMDvfcdZZcg7Fo9ukFgTS-_QNrHno3Amy2bgYYuG0IPpV4xnmygxU1bf1oCxcvP9eL_Yf0X531jQjko5oliiJA5IxI1l7ncQlrTBZC9NoQm04tbJ6pIErGJxPv8h4="
//     ]
//   },
//   {
//     "university_id": "790d9aa3-7fbc-59b3-98fb-c240c35d14c9",
//     "field": "extracurriculars",
//     "id": "f16daba7-176e-4c21-95b4-48a7e4a181f1",
//     "source": [
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqALMNPl4F_X_wUtGzgyjO8TuMRPsiimTdMN7f5h0cffOPg8-7VJA8HPH4fdiR8rSDXNiiLLd2sCtHWfwmyYuvtDkihU1lhyXSxKXF73PcXCsXZWSp-kLXxK8FzBCe0QzyD-bkyU3i6aIJ20nH4f0d9KVVEcU-VGA6zKSzaF2ork8DmJD9Lv3ypym8xjEs01XAPBopI7f5diQurI=",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqAJpnpgDtoXHhAVNm5wpcNJG3JwIbYyYXjtscSb9JvODacqg-yL-EUYMx8YUCWO0rvK4e4jdeKIzuLe7Y6-nbb_-dNx8u9cegVk5RZksidmoR9mbKkqIw3h1nYl1AipTn2dYfYAu7c6ZLA==",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqAImvVnADe_Gdb0ZN86BIjUrN4x8nK3_gjwgYsmC5jOtCiGCmMb_4H10lDTMqqhrzdnOnp7y_GCC-Q1AtObaW8n8Ju7JTnMSMgz8S5G_8WQN3VDuDvXILTVlXgCTf34=",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqAL4yrLOu94vqSAnOj2eLQzXAJGZYgE_XPvzE8_-HiS8ZCXsEeTXtwcxlGYCnbX2iIU-wbAXUHOPnI_8jRd5296c4o3iRgGYDnvM1Mh70aKf49Q95Grq3pg0r8vsa_5HJFiw4A==",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqAJANO8mlAq3bohFLl6Cek18UhCKcxM8f6_Npk4hg_Ft4Q9TvYEl1LhvvMeYSlLLgEC3N0oGC_z-yBD-W1cxQu_GVrd31xJSkIRIGQSFi_B4py8df3ET_Ykoh2BvDn5b1HeDwE1sRRxWxCjQrmNyXuGAjadPebOxT7TzG7trdshXNkrABBRXPZ0q",
//       "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AWQVqAKC0yEa08QNYwG1UW8D6orqS7Aqsp1y48SlciqG0MHb5zW00W1ypOwo-JoZvFxa7wtML7BSvkSXY0DKtUMsWZWF26RvlftakREfSsz__BivkLg7zIZGYdWV4KW4oJEpktvlIfqsX2rEuW26epS15541hMELh-nEw9Y3mqkk1zbhqMXdLuA6Pxq8AePztAGWxTux7g=="
//     ]
//   }
// ]

async function updateUniversites(
  universityId: string,
  data: UniversityData
): Promise<UniversityResponse> {
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/${universityId}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      }
    );

    if (!response.ok) {
      const errorText = await response.text(); // log the actual response
      console.error("API Error Response:", response.status, errorText);
      throw new Error("Failed to update university data");
    }

    return response.json();
  } catch (error) {
    console.error("Error updating university:", error);
    throw error;
  }
}

type PageProps = {
  unId: string;
};

// export default async function UniversityPage({
//   params,
// }: {
//   params: Promise<{ id: string }>;
// })

export default async function University({
  params,
}: {
  params: Promise<PageProps>;
}) {
  const { unId } = await params;

  
  const university = await getUniversity(unId);
  
  const universitySources = await getUniversitySources(unId)
  // console.log(universitySources, "universitySources")

  const session = await auth();
  const token = session?.backendToken;
  // const university = universities.map((university) => university)
  console.log("Initial college data:", university);

  const universityData = {
    id: university.id,
    version: university.version,
    unid: university.unid,
    s_card_id: university.s_card_id,
    name: university.name,
    description: university.description,
    website: university.website,
    logo_url: university.media?.logo_url,
    banner_image_url: university.media?.banner_image_url,
    contact_phone: university.contact?.phone,
    contact_email: university.contact?.email,
    city: university.location?.city,
    state: university.location?.state,
    region: university.location?.region,
    division: university.location?.division,
    address: university.location?.address,
    latitude: university.location?.latitude,
    longitude: university.location?.longitude,
    ownership: university.academics?.ownership,
    tuition_in_state: university.academics?.tuition?.in_state,
    tuition_out_of_state: university.academics?.tuition?.out_of_state,
    common_app_url: university.academics?.application_methods?.common_app_url,
    institution_url: university.academics?.application_methods?.institution_url,
    admission_rate: university.academics?.admission_rate,
    graduation_rate: university.academics?.graduation_rate,
    early_action_deadline: university.academics?.deadline?.early_action,
    regular_deadline: university.academics?.deadline?.regular,
    transfer_deadline: university.academics?.deadline?.transfer,
    sat_optional: university.admissions?.optional,
    sat_min: university.admissions?.SAT?.min,
    sat_max: university.admissions?.SAT?.max,
    sat_avg: university.admissions?.SAT?.avg,
    sat_perc25: university.admissions?.SAT?.perc25,
    sat_perc50: university.admissions?.SAT?.perc50,
    sat_perc75: university.admissions?.SAT?.perc75,
    act_min: university.admissions?.ACT?.min,
    act_max: university.admissions?.ACT?.max,
    act_avg: university.admissions?.ACT?.avg,
    act_perc25: university.admissions?.ACT?.perc25,
    act_perc50: university.admissions?.ACT?.perc50,
    act_perc75: university.admissions?.ACT?.perc75,
    cgpa_min: university.admissions?.CGPA?.min,
    cgpa_max: university.admissions?.CGPA?.max,
    cgpa_avg: university.admissions?.CGPA?.avg,
    cgpa_perc25: university.admissions?.CGPA?.perc25,
    cgpa_perc50: university.admissions?.CGPA?.perc50,
    cgpa_perc75: university.admissions?.CGPA?.perc75,
    weighted_CGPA_min: university.admissions?.weighted_CGPA?.min,
    weighted_CGPA_max: university.admissions?.weighted_CGPA?.max,
    weighted_CGPA_avg: university.admissions?.weighted_CGPA?.avg,
    weighted_CGPA_perc25: university.admissions?.weighted_CGPA?.perc25,
    weighted_CGPA_perc50: university.admissions?.weighted_CGPA?.perc50,
    weighted_CGPA_perc75: university.admissions?.weighted_CGPA?.perc75,
    programs: university.programs || [],
    athletics: university.athletics || [],
    extracurriculars: university.extracurriculars || [],
  } as University;

  const universitySourceData = universitySources
  return (
    <main className="container mx-auto mt-4">
      {/* Client component to update the store */}
      <UniversityStoreUpdater
        universityId={unId}
        universityName={university.name || ""}
        universityStatus={university.status || ""}
      />

      <h1 className="font-bold text-2xl px-4 flex items-center gap-2 pt-4">
        <Link href={`/admin/universities`}>
          <ChevronLeft className="size-8 stroke-primary" />
        </Link>
        <div> Editing {university.name}</div>
        {/* Request for Approval Button */}
      {university.status?.toLowerCase() === "draft" && <ApprovalButton universityId={university.id} />}
      {university.status?.toLowerCase() === "pending_approval" && (
        <ApproveRejectButton universityId={university.id} />
      )}
      </h1>

      <div className="">
        <UniversityFormWrapper university={universityData} universitySourceData={universitySourceData} />
      </div>
    </main>
  );
}
