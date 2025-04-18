"use client"

import {
    ColumnDef,
    flexRender,
    getCoreRowModel,
    getPaginationRowModel,
    useReactTable,
    ColumnFiltersState,
    getFilteredRowModel
} from "@tanstack/react-table"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { useState } from "react"
import { ChevronDown, Search } from "lucide-react"
import { College } from "@/types/admin-universtiy"

interface DataTableProps<TData, TValue> {
    columns: ColumnDef<TData, TValue>[]
    data: TData[]
}

export const universities = [
    {
        "id": 1,
        "version": "0.0.1",
        "unid": "38420cfb-3f2e-473c-ab7d-2efe9429880d",
        "s_card_id": 439969,
        "name": "Acupuncture and Massage College",
        "description": "Acupuncture and Massage College is a private for-profit institution in Miami, Florida. It offers associate's, bachelor's, and master's degrees primarily in health professions. The student-to-faculty ratio is 24 to 1.",
        "website": "www.amcollege.edu/",
        "contact": {
            "phone": "(305) 595-9500",
            "email": "info@fcim.edu"
        },
        "media": {
            "logo_url": "https://www.amcollege.edu/hubfs/logo.png",
            "banner_image_url": "https://www.amcollege.edu/hubfs/banner-image.jpg"
        },
        "location": {
            "city": "Miami",
            "state": "FL",
            "region": "South",
            "division": "South Atlantic",
            "address": "10506 N Kendall Drive",
            "latitude": 25.686382,
            "longitude": -80.364141
        },
        "academics": {
            "ownership": "proprietary",
            "tuition": {
                "in_state": 10425,
                "out_of_state": 10425
            },
            "application_methods": {
                "common_app_url": "https://www.commonapp.org/",
                "institution_url": "http://www.amcollege.edu/admissions"
            },
            "deadline": {
                "early_action": null,
                "regular": null,
                "transfer": null
            },
            "admission_rate": null,
            "graduation_rate": null
        },
        "admissions": {
            "optional": true,
            "SAT": {
                "min": null,
                "max": null,
                "avg": null,
                "perc25": null,
                "perc50": null,
                "perc75": null
            },
            "ACT": {
                "min": null,
                "max": null,
                "avg": null,
                "perc25": null,
                "perc50": null,
                "perc75": null
            },
            "CGPA": {
                "min": null,
                "max": null,
                "avg": null,
                "perc25": null,
                "perc50": null,
                "perc75": null
            },
            "weighted_CGPA": {
                "min": null,
                "max": null,
                "avg": null,
                "perc25": null,
                "perc50": null,
                "perc75": null
            }
        },
        "programs": [
            {
                "id": 1,
                "title": "Alternative and Complementary Medicine and Medical Systems",
                "designation": "Bachelor's Degree",
                "level": 3,
                "duration": null,
                "credits": null,
                "cost_per_credit": {
                    "in_state": null,
                    "out_of_state": null
                },
                "field": "Alternative and Complementary Medicine"
            }
        ],
        "athletics": [],
        "extracurriculars": []
    },
    {
        "id": 3,
        "version": "0.0.1",
        "unid": "72ff249e-2918-4df3-bc8f-4e40deb6a6bc",
        "s_card_id": 483595,
        "name": "Ana G. Mendez University",
        "description": "Ana G. Mendez University is a private, not-for-profit institution located in Orlando, Florida. It offers certificates, associate's, bachelor's, master's, and doctorate degrees. As of Fall 2023, it has a student population of 8,382 with 4,915 undergraduate students.",
        "website": "www.agmu.edu/",
        "contact": {
            "phone": "(407) 867-3677",
            "email": "clcamacho@agmu.edu, moncastro@agmu.edu"
        },
        "media": {
            "logo_url": "https://www.amcollege.edu/hubfs/logo.png",
            "banner_image_url": "https://www.amcollege.edu/hubfs/banner-image.jpg"
        },
        "location": {
            "city": "Orlando",
            "state": "FL",
            "region": "South",
            "division": "South Atlantic",
            "address": "5575 South Semoran Blvd. Suite #502",
            "latitude": 28.482195,
            "longitude": -81.30843
        },
        "academics": {
            "ownership": "private nonprofit",
            "tuition": {
                "in_state": 13575,
                "out_of_state": 13575
            },
            "application_methods": {
                "common_app_url": "https://www.commonapp.org/",
                "institution_url": "http://www.agmu.edu/admissions/application"
            },
            "deadline": {
                "early_action": null,
                "regular": null,
                "transfer": null
            },
            "admission_rate": null,
            "graduation_rate": null
        },
        "admissions": {
            "optional": true,
            "SAT": {
                "min": null,
                "max": null,
                "avg": null,
                "perc25": null,
                "perc50": null,
                "perc75": null
            },
            "ACT": {
                "min": null,
                "max": null,
                "avg": null,
                "perc25": null,
                "perc50": null,
                "perc75": null
            },
            "CGPA": {
                "min": null,
                "max": null,
                "avg": null,
                "perc25": null,
                "perc50": null,
                "perc75": null
            },
            "weighted_CGPA": {
                "min": null,
                "max": null,
                "avg": null,
                "perc25": null,
                "perc50": null,
                "perc75": null
            }
        },
        "programs": [
            {
                "id": 10,
                "title": "Criminology",
                "designation": "Bachelor's Degree",
                "level": 3,
                "duration": "Not explicitly stated in the provided search results",
                "credits": 120,
                "cost_per_credit": {
                    "in_state": 395,
                    "out_of_state": 395
                },
                "field": "Criminology"
            },
            {
                "id": 11,
                "title": "Health and Medical Administrative Services",
                "designation": "Bachelor's Degree",
                "level": 3,
                "duration": "Not explicitly mentioned in provided data",
                "credits": 120,
                "cost_per_credit": {
                    "in_state": 395,
                    "out_of_state": 395
                },
                "field": "Health Administration"
            },
            {
                "id": 12,
                "title": "Business Administration, Management and Operations",
                "designation": "Bachelor's Degree",
                "level": 3,
                "duration": "4 years",
                "credits": 123,
                "cost_per_credit": {
                    "in_state": 395,
                    "out_of_state": 395
                },
                "field": "Business Administration, Management and Operations"
            },
            {
                "id": 13,
                "title": "Accounting and Related Services",
                "designation": "Bachelor's Degree",
                "level": 3,
                "duration": "4 years",
                "credits": 123,
                "cost_per_credit": {
                    "in_state": 300,
                    "out_of_state": 500
                },
                "field": "Accounting"
            },
            {
                "id": 14,
                "title": "Management Information Systems and Services",
                "designation": "Bachelor's Degree",
                "level": 3,
                "duration": null,
                "credits": null,
                "cost_per_credit": {
                    "in_state": 395,
                    "out_of_state": 395
                },
                "field": "Management Information Systems"
            }
        ],
        "athletics": [
            {
                "id": 1,
                "title": "Men's Volleyball",
                "gender": "Male",
                "division": "NAIA",
                "div_num": 2
            },
            {
                "id": 2,
                "title": "Women's Volleyball",
                "gender": "Female",
                "division": "NAIA",
                "div_num": 2
            },
            {
                "id": 3,
                "title": "Baseball",
                "gender": "Male",
                "division": "NAIA",
                "div_num": 2
            },
            {
                "id": 4,
                "title": "Men's Track and Field",
                "gender": "Male",
                "division": "NAIA",
                "div_num": 2
            },
            {
                "id": 5,
                "title": "Women's Track and Field",
                "gender": "Female",
                "division": "NAIA",
                "div_num": 2
            },
            {
                "id": 6,
                "title": "Men's Weightlifting",
                "gender": "Male",
                "division": "NAIA",
                "div_num": 2
            },
            {
                "id": 7,
                "title": "Women's Weightlifting",
                "gender": "Female",
                "division": "NAIA",
                "div_num": 2
            },
            {
                "id": 8,
                "title": "Men's Relays",
                "gender": "Male",
                "division": "NAIA",
                "div_num": 2
            },
            {
                "id": 9,
                "title": "Women's Relays",
                "gender": "Female",
                "division": "NAIA",
                "div_num": 2
            },
            {
                "id": 10,
                "title": "Men's Wrestling",
                "gender": "Male",
                "division": "NAIA",
                "div_num": 2
            },
            {
                "id": 11,
                "title": "Women's Taekwondo",
                "gender": "Female",
                "division": "NAIA",
                "div_num": 2
            },
            {
                "id": 12,
                "title": "Men's Taekwondo",
                "gender": "Male",
                "division": "NAIA",
                "div_num": 2
            },
            {
                "id": 13,
                "title": "Swimming (Men's)",
                "gender": "Male",
                "division": "NAIA",
                "div_num": 2
            },
            {
                "id": 14,
                "title": "Swimming (Women's)",
                "gender": "Female",
                "division": "NAIA",
                "div_num": 2
            },
            {
                "id": 15,
                "title": "Cross Country (Men's)",
                "gender": "Male",
                "division": "NAIA",
                "div_num": 2
            },
            {
                "id": 16,
                "title": "Cross Country (Women's)",
                "gender": "Female",
                "division": "NAIA",
                "div_num": 2
            },
            {
                "id": 17,
                "title": "Table Tennis (Men's)",
                "gender": "Male",
                "division": "NAIA",
                "div_num": 2
            },
            {
                "id": 18,
                "title": "Table Tennis (Women's)",
                "gender": "Female",
                "division": "NAIA",
                "div_num": 2
            },
            {
                "id": 19,
                "title": "Softball (Women's)",
                "gender": "Female",
                "division": "NAIA",
                "div_num": 2
            },
            {
                "id": 20,
                "title": "Judo (Men's)",
                "gender": "Male",
                "division": "NAIA",
                "div_num": 2
            },
            {
                "id": 21,
                "title": "Judo (Women's)",
                "gender": "Female",
                "division": "NAIA",
                "div_num": 2
            },
            {
                "id": 22,
                "title": "Basketball (Men's)",
                "gender": "Male",
                "division": "NAIA",
                "div_num": 2
            },
            {
                "id": 23,
                "title": "Basketball (Women's)",
                "gender": "Female",
                "division": "NAIA",
                "div_num": 2
            },
            {
                "id": 24,
                "title": "Soccer/Fútbol (Men's)",
                "gender": "Male",
                "division": "NAIA",
                "div_num": 2
            },
            {
                "id": 25,
                "title": "Soccer/Fútbol (Women's)",
                "gender": "Female",
                "division": "NAIA",
                "div_num": 2
            },
            {
                "id": 26,
                "title": "Beach Volleyball (Men's)",
                "gender": "Male",
                "division": "NAIA",
                "div_num": 2
            },
            {
                "id": 27,
                "title": "Beach Volleyball (Women's)",
                "gender": "Female",
                "division": "NAIA",
                "div_num": 2
            }
        ],
        "extracurriculars": [
            {
                "id": 1,
                "title": "Student Associations",
                "type": "Leadership and Social Skills"
            },
            {
                "id": 2,
                "title": "Sports clubs",
                "type": "Recreational"
            },
            {
                "id": 3,
                "title": "Cultural clubs",
                "type": "Cultural Enrichment"
            },
            {
                "id": 4,
                "title": "Academic clubs",
                "type": "Scholarship and Research"
            },
            {
                "id": 5,
                "title": "Community service organizations",
                "type": "Service Learning"
            },
            {
                "id": 6,
                "title": "Music and performance groups",
                "type": "Performing Arts"
            }
        ]
    },
]

export default function AdminUniversityTable<TData, TValue>({
    columns,
    data
}: DataTableProps<TData, TValue>) {
    const [isOpen, setIsOpen] = useState(false);
    const pageSizeOptions = [5, 10, 20, 50];
    const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([])

    const table = useReactTable({
        data,
        columns,
        getCoreRowModel: getCoreRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
        onColumnFiltersChange: setColumnFilters,
        getFilteredRowModel: getFilteredRowModel(),
        initialState: {
            pagination: {
                pageSize: 10,
                pageIndex: 0
            }
        },
        state: {
            columnFilters,
        }
    });

    return (
        <div className="mx-auto space-y-4">
            {/* Search Input */}
            <div className="flex items-center pt-10">
                <div className="relative w-full">
                    <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                        placeholder="Search universities by name..."
                        value={(table.getColumn("name")?.getFilterValue() as string) ?? ""}
                        onChange={(event) =>
                            table.getColumn("name")?.setFilterValue(event.target.value)
                        }
                        className="w-full pl-9 h-10"
                    />
                </div>
            </div>

            {/* Table Container */}
            <div className="border rounded-md overflow-hidden">
                <div className="relative">
                    <div className="overflow-hidden">
                        {/* Table with fixed header and scrollable body */}
                        <ScrollArea className="h-96 rounded-md border">
                            <Table className="border-collapse w-full">
                                <TableHeader className="bg-gray-50 sticky top-0 z-10">
                                    {table.getHeaderGroups().map((headerGroup) => (
                                        <TableRow key={headerGroup.id} className="border-b">
                                            {headerGroup.headers.map((header) => (
                                                <TableHead
                                                    key={header.id}
                                                    className="font-medium text-gray-600 px-6 py-1 text-center whitespace-nowrap"
                                                    style={{ width: header.getSize() }}
                                                >
                                                    {header.isPlaceholder
                                                        ? null
                                                        : flexRender(
                                                            header.column.columnDef.header,
                                                            header.getContext()
                                                        )}
                                                </TableHead>
                                            ))}
                                        </TableRow>
                                    ))}
                                </TableHeader>
                                <TableBody>
                                    {table.getRowModel().rows?.length ? (
                                        table.getRowModel().rows.map((row) => (
                                            <TableRow
                                                key={row.id}
                                                data-state={row.getIsSelected() && "selected"}
                                                className="border-b hover:bg-gray-50"
                                            >
                                                {row.getVisibleCells().map((cell) => (
                                                    <TableCell
                                                        key={cell.id}
                                                        className="px-10 py-1 whitespace-nowrap text-xs text-center"
                                                        style={{ width: "100px" }}
                                                    >
                                                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                                    </TableCell>
                                                ))}
                                            </TableRow>
                                        ))
                                    ) : (
                                        <TableRow>
                                            <TableCell colSpan={columns.length} className="h-24 text-center text-gray-500">
                                                No results found.
                                            </TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </ScrollArea>
                    </div>
                </div>
            </div>

            {/* Pagination Controls */}
            <div className="flex items-center justify-between py-4">
                <div className="flex items-center gap-2 text-sm text-gray-500">
                    Showing
                    <span className="font-medium text-gray-700 px-1">
                        {table.getState().pagination.pageIndex * table.getState().pagination.pageSize + 1}
                    </span>
                    to
                    <span className="font-medium text-gray-700 px-1">
                        {Math.min(
                            (table.getState().pagination.pageIndex + 1) * table.getState().pagination.pageSize,
                            table.getFilteredRowModel().rows.length
                        )}
                    </span>
                    of
                    <span className="font-medium text-gray-700 px-1">{table.getFilteredRowModel().rows.length}</span>
                    entries

                    {/* Page size dropdown */}
                    <div className="relative ml-4">
                        <Button
                            variant="outline"
                            size="sm"
                            className="flex items-center gap-1 h-9 px-3 bg-white"
                            onClick={() => setIsOpen(!isOpen)}
                        >
                            Page Size: {table.getState().pagination.pageSize}
                            <ChevronDown className="h-4 w-4 ml-1" />
                        </Button>

                        {isOpen && (
                            <div className="absolute top-full mt-1 w-full z-10 bg-white border rounded-md shadow-md">
                                {pageSizeOptions.map(size => (
                                    <div
                                        key={size}
                                        className="px-3 py-2 hover:bg-gray-100 cursor-pointer text-sm"
                                        onClick={() => {
                                            table.setPageSize(size);
                                            setIsOpen(false);
                                        }}
                                    >
                                        Page Size: {size}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                <div className="flex items-center space-x-2">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => table.previousPage()}
                        disabled={!table.getCanPreviousPage()}
                        className="h-9 px-3 bg-white"
                    >
                        Previous
                    </Button>

                    <div className="flex items-center gap-1 text-sm">
                        <span className="font-medium text-gray-700">
                            {table.getState().pagination.pageIndex + 1}
                        </span>
                        <span className="text-gray-500">
                            of {table.getPageCount()}
                        </span>
                    </div>

                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => table.nextPage()}
                        disabled={!table.getCanNextPage()}
                        className="h-9 px-3 bg-white"
                    >
                        Next
                    </Button>
                </div>
            </div>
        </div>
    );
}