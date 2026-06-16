using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Patient.API.Migrations.PatientDb
{
    /// <inheritdoc />
    public partial class AddPatientEditFields : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Phone",
                table: "Patients",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Gender",
                table: "Patients",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "BloodGroup",
                table: "Patients",
                type: "nvarchar(10)",
                maxLength: 10,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "HomeAddress",
                table: "Patients",
                type: "nvarchar(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "EmergencyContact",
                table: "Patients",
                type: "nvarchar(200)",
                maxLength: 200,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(name: "Phone",            table: "Patients");
            migrationBuilder.DropColumn(name: "Gender",           table: "Patients");
            migrationBuilder.DropColumn(name: "BloodGroup",       table: "Patients");
            migrationBuilder.DropColumn(name: "HomeAddress",      table: "Patients");
            migrationBuilder.DropColumn(name: "EmergencyContact", table: "Patients");
        }
    }
}
